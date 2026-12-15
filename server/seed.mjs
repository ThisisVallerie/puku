import { openDatabase } from './database.mjs';
import { journal } from './journal.mjs';

// Run manually. Never populate new registrations or restore deleted entries at startup.
const rows = [
  ['11-25','09:00',45,'Algorithm Study','Big O notation','Good','Phone','I compared two solutions by counting loop iterations.'],
  ['11-26','15:30',30,'CB Practice','Personal values','Great','None','I picked two examples from our group project for the reflection.'],
  ['11-27','13:15',50,'Algorithm Study','Binary search','Okay','Noise','I kept missing the last element. I need to check the loop boundary.'],
  ['11-28','10:00',25,'CB Practice','Ethical decision making','Good','People','I wrote a short response to the case about fairness.'],
  ['11-29','19:00',35,'Algorithm Study','Insertion sort','Great','None','Tracing each swap made the sorted part easy to spot.'],
  ['11-30','14:00',40,'CB Practice','Group presentation outline','Good','Phone','I drafted the opening and picked a question for the class.'],
  ['12-01','08:30',55,'Algorithm Study','Merge sort','Hard','Tiredness','I can split the array, but I need more practice merging uneven halves.'],
  ['12-01','16:00',20,'CB Practice','Presentation rehearsal','Great','None','My introduction now fits in two minutes.'],
  ['12-02','11:00',35,'Data Structures','Stacks and queues','Good','Noise','I used a stack to check balanced parentheses.'],
  ['12-03','09:30',45,'Algorithm Study','Recursion and base cases','Great','None','Drawing the call stack helped me follow each return value.'],
  ['12-04','14:00',50,'CB Practice','Community project proposal','Okay','People','I finished the objectives. The timeline still needs work.'],
  ['12-05','10:15',30,'Algorithm Study','Quicksort partitioning','Good','Phone','I tested the pivot rule on an already sorted array.'],
  ['12-06','18:30',25,'CB Practice','Peer feedback','Good','Tiredness','I shortened the conclusion and added an example about inclusion.'],
  ['12-07','13:00',40,'Discrete Mathematics','Graphs and paths','Great','None','I checked the degree sum on three different graphs.'],
  ['12-08','09:00',45,'Algorithm Study','Breadth-first search','Good','Phone','I used a queue and marked nodes when I added them.'],
  ['12-08','10:30',25,'Algorithm Study','Depth-first search','Okay','Noise','I traced the recursive version and compared the order with BFS.'],
  ['12-09','09:15',50,'Algorithm Study','Shortest paths','Great','None','I solved two weighted graph questions without looking at the answer key.'],
  ['12-09','15:00',30,'CB Practice','Final presentation practice','Great','None','I finished the full rehearsal with time left for questions.']
];

const db = openDatabase(process.env.PUKU_DB || '.puku/app.sqlite');
try {
  db.exec('BEGIN IMMEDIATE');
  const owners = process.argv[2]
    ? db.prepare('SELECT id FROM users WHERE email=?').all(process.argv[2])
    : db.prepare('SELECT id FROM users').all();
  if (owners.length !== 1) throw new Error('Supply one registered email as the script argument.');
  const owner = owners[0].id;
  const existing = new Set(journal(db, owner, 'GET').map(entry => entry.id));
  let added = 0;
  for (const [day, startedAt, durationMinutes, topic, studied, rating, reason, reflection] of rows) {
    const date = '2026-' + day;
    const id = 'sample-' + date + '-' + startedAt.replace(':','');
    if (existing.has(id)) continue;
    const end = new Date(date + 'T' + startedAt + ':00Z').getTime() + durationMinutes * 60000;
    const reminders = {Great:0, Good:1, Okay:2, Hard:3}[rating];
    const distractions = {lookedDown:0, turnedSide:0, lookedUp:0, eyesAway:0};
    const direction = {Phone:'lookedDown', Noise:'turnedSide', People:'turnedSide', Tiredness:'eyesAway'}[reason];
    if (direction) distractions[direction] = reminders;
    journal(db, owner, 'POST', null, {
      id, date, startedAt, endedAt:new Date(end).toISOString().slice(11,16),
      durationMinutes, topic, studied, rating, reflection, distractedBy:[reason],
      untracked:false, reminders, distractions, onScreenMinutes:durationMinutes - reminders * 3
    });
    added++;
  }
  db.exec('COMMIT');
  console.log('Added', added, 'sample sessions.');
} finally {
  db.close();
}
