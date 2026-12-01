# IELTS Classroom Kit

A small offline website for IELTS lessons. No sign-in, no internet needed, nothing sent anywhere.

**Open it:** double-click `index.html`. If the microphone recorder is blocked, serve the folder instead:

```bash
python3 -m http.server 8765 --directory "Edu kits"
```

and open http://localhost:8765.

## Tools

| Tool | What it does |
|---|---|
| Exam Timer | IELTS timings for Speaking, Writing, Reading and Listening; multi-stage sequences, beeps, fullscreen, keyboard shortcuts |
| Speaking Cards | Random Part 1 topics, Part 2 cue cards with 1-min prep → 2-min talk, linked Part 3 questions, voice recorder |
| Writing Pad | Task 1/2 prompts, live word count vs 150/250, timer, checks for contractions, informal words, repetition, linking words, overview/conclusion |
| Band Calculator | Listening & Reading (Academic/GT) raw → band, Writing & Speaking criteria → band, overall band with official rounding |
| Name Picker | Spinning wheel over your class list, optional "remove after pick" |
| Pairs & Groups | Examiner/candidate speaking pairs or random groups, mark absent students |
| Vocabulary | Topic word sets as flashcards or a quiz; add your own sets (paste from Excel works) |
| Speed Dating | Two rows of partners; the outer row moves one seat each round so everyone meets everyone. Optional speaker swap halfway, and a Part 1 / Part 3 / custom question each round |
| Station Rotation | Splits the class into one group per station, rotates them on a timer, and shows the full rotation plan |
| Gallery Walk | Groups move between posters or essays with a task card and rotating roles (reader, note-taker…) |

The three activities share a round timer: each round starts with a short "move" phase, then work time, and it runs through every round on its own. **Projector view** makes the timer and the current round full screen. Absences you mark in one activity apply to Pairs & Groups and the other activities for the rest of the lesson.

## Editing content

All questions, cue cards, writing prompts and word sets are in `js/data.js`. They are original practice prompts, not official test material. Band conversion tables are in `js/bands.js`.

The class list, custom word sets and writing drafts are saved in the browser's local storage.
