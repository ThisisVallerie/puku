import { useEffect, useRef, useState } from "react";
import * as ort from "onnxruntime-web";

const MODEL_URL = "/models/puku_random_forest_model.onnx";
const CONFIG_URL = "/models/puku_model_config.json";
const ORT_VERSION = "1.31.1";

function buildInput(features, featureNames) {
  const categorical = {
    eyeState: features.eyeState,
    yawDirection: features.yawDirection,
    pitchDirection: features.pitchDirection,
  };

  const values = {
    averageEAR: features.averageEAR,
    headYaw: features.headYaw,
    headPitch: features.headPitch,
    headRoll: features.headRoll,
    eyeDuration: features.eyeDuration,
    yawDuration: features.yawDuration,
    pitchDuration: features.pitchDuration,
  };

  const categories = {
    eyeState: ["closed", "open", "squinting"],
    yawDirection: ["left", "neutral", "right"],
    pitchDirection: ["down", "neutral"],
  };

  for (const [field, options] of Object.entries(categories)) {
    for (const category of options) {
      values[`${field}_${category}`] = categorical[field] === category ? 1 : 0;
    }
  }

  const ordered = featureNames.map((name) => values[name]);

  if (
    ordered.length !== 15 ||
    ordered.some((value) => typeof value !== "number" || !Number.isFinite(value))
  ) {
    throw new Error("Input model tidak valid: 15 fitur harus berupa angka yang valid.");
  }

  return ordered;
}

function parsePrediction(output, labels) {
  if (!output || !output.data || output.data.length === 0) {
    throw new Error("Output label dari model ONNX kosong.");
  }

  const rawLabel = output.data[0];
  let label = null;

  if (typeof rawLabel === "string") {
    label = rawLabel;
  } else if (typeof rawLabel === "bigint") {
    label = labels[Number(rawLabel)];
  } else if (typeof rawLabel === "number" && Number.isInteger(rawLabel)) {
    label = labels[rawLabel];
  }

  if (!label || !labels.includes(label)) {
    throw new Error(
      `Label output ONNX tidak dikenali: ${String(rawLabel)}. Label tersedia: ${labels.join(", ")}.`,
    );
  }

  return { label, probabilities: null };
}

export default function usePukuModel(features, enabled) {
  const sessionRef = useRef(null);
  const lastInferenceAtRef = useRef(0);
  const inferenceBusyRef = useRef(false);
  const [modelStatus, setModelStatus] = useState("Memuat model AI...");
  const [modelError, setModelError] = useState("");
  const [prediction, setPrediction] = useState(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        ort.env.wasm.numThreads = 1;
        ort.env.wasm.wasmPaths = {
          mjs: `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/ort-wasm-simd-threaded.jsep.mjs`,
          wasm: `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/ort-wasm-simd-threaded.jsep.wasm`,
        };

        const configResponse = await fetch(CONFIG_URL);
        if (!configResponse.ok) {
          throw new Error("Konfigurasi model tidak ditemukan.");
        }

        const config = await configResponse.json();
        if (
          config.input_feature_count !== 15 ||
          config.model_input_features?.length !== 15 ||
          !Array.isArray(config.class_labels) ||
          config.class_labels.length !== 3
        ) {
          throw new Error("Konfigurasi model tidak sesuai dengan 15 fitur dan 3 kelas.");
        }

        const session = await ort.InferenceSession.create(MODEL_URL, {
          executionProviders: ["wasm"],
        });

        if (cancelled) {
          await session.release();
          return;
        }

        sessionRef.current = { session, config };
        setIsReady(true);
        setModelStatus("Model AI siap");
        setModelError("");
        console.info("[PUKU] Model ONNX siap", {
          inputNames: session.inputNames,
          outputNames: session.outputNames,
        });
      } catch (error) {
        console.error("[PUKU] Gagal memuat model:", error);
        if (!cancelled) {
          setModelError(error.message || "Gagal memuat model AI.");
          setModelStatus("Model AI gagal dimuat");
        }
      }
    }

    load();

    return () => {
      cancelled = true;
      const session = sessionRef.current?.session;
      sessionRef.current = null;
      if (session) session.release();
    };
  }, []);

  const latestFeaturesRef = useRef(features);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    latestFeaturesRef.current = features;
  }, [features]);

  useEffect(() => {
    async function predict() {
      if (!enabled || !features) {
        setPrediction(null);
        return;
      }

      if (!sessionRef.current) return;

      const now = performance.now();
      if (inferenceBusyRef.current || now - lastInferenceAtRef.current < 200) {
        return;
      }

      inferenceBusyRef.current = true;
      lastInferenceAtRef.current = now;

      try {
        const { session, config } = sessionRef.current;
        // Selalu pakai fitur TERBARU, bukan fitur saat inference dimulai.
        const currentFeatures = latestFeaturesRef.current ?? features;
        const inputValues = buildInput(currentFeatures, config.model_input_features);
        const inputName = session.inputNames[0];
        if (!inputName) throw new Error("Nama input model ONNX tidak ditemukan.");

        const tensor = new ort.Tensor(
          "float32",
          Float32Array.from(inputValues),
          [1, 15],
        );

        const labelOutputName = session.outputNames[0];
        if (!labelOutputName) {
          throw new Error("Output label model ONNX tidak ditemukan.");
        }

        const outputs = await session.run(
          { [inputName]: tensor },
          [labelOutputName],
        );
        if (!mountedRef.current) return;

        const result = parsePrediction(
          outputs[labelOutputName],
          config.class_labels,
        );

        setPrediction(result);
        setModelError("");
      } catch (error) {
        console.error("[PUKU] Inference gagal:", error);
        if (mountedRef.current) {
          setPrediction(null);
          setModelError(error.message || "Prediksi tidak dapat dilakukan.");
        }
      } finally {
        inferenceBusyRef.current = false;
      }
    }

    predict();
  }, [features, enabled, isReady]);

  return { prediction, modelStatus, modelError, isReady };
}
