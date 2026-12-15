import { userKey } from './data/accounts';
import { useRef, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';

const sounds = [
  { id: 'bubble', name: 'Bubble Pop', url: new URL('../circus-bubble-pop.mp3', import.meta.url).href },
  { id: 'keypad', name: 'Keypad', url: new URL('../mocor-os-keypad-sound.mp3', import.meta.url).href }
];

export function useReminderAudio() {
  const [choice, setChoice] = useState(() => localStorage.getItem(userKey('puku-sound')) || 'bubble');
  const [volume, setVolume] = useState(() => Number(localStorage.getItem(userKey('puku-volume')) ?? 75));
  const previous = useRef(volume || 75);
  const audio = useRef<HTMLAudioElement>(null);
  const [unavailable, setUnavailable] = useState(false);

  function play() {
    const player = audio.current;
    if (!player || !volume) return;
    setUnavailable(false);
    player.volume = volume / 100;
    player.currentTime = 0;
    player.play().catch(error => {
      if (error.name !== 'AbortError') setUnavailable(true);
    });
  }

  function changeVolume(level: number) {
    if (level) previous.current = level;
    if (audio.current) audio.current.volume = level / 100;
    setVolume(level);
    localStorage.setItem(userKey('puku-volume'), String(level));
  }

  const sound = volume ? <Volume2 size={21}/> : <VolumeX size={21}/>;
  const toggle = () => changeVolume(volume ? 0 : previous.current);
  const controls = <>
    <label htmlFor="reminder-sound">Reminder sound</label>
    <select id="reminder-sound" value={choice} onChange={event => {
      setChoice(event.target.value);
      localStorage.setItem(userKey('puku-sound'), event.target.value);
    }}>
      {sounds.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
    <label htmlFor="voice-level">Volume <b>{volume}%</b></label>
    <div>
      <button onClick={toggle} aria-label={volume ? 'Mute' : 'Unmute'}>{sound}</button>
      <input id="voice-level" type="range" min="0" max="100" value={volume}
        onChange={e => changeVolume(Number(e.target.value))}/>
    </div>
  </>;
  const player = <audio ref={audio} preload="auto" src={(sounds.find(item => item.id === choice) ?? sounds[0]).url}/>;
  return { audio, player, controls, sound, volume, play, unavailable };
}
