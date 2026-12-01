/* Home: overview of every tool. */
(function () {
  const { icon } = Kit;
  const TOOLS = [
    ['timer', 'timer', 'Exam Timer', 'Real timings for all four papers. Full tests run stage by stage with beeps.'],
    ['speaking', 'mic', 'Speaking Cards', 'Part 1 topics, Part 2 cue cards with prep and talk timers, linked Part 3 questions.'],
    ['writing', 'pen', 'Writing Pad', 'Live word count against 150 / 250, a timer and quick style checks.'],
    ['bands', 'target', 'Band Calculator', 'Raw scores and criteria to bands, with the official overall rounding.']
  ];
  const CLASS = [
    ['picker', 'wheel', 'Name Picker', 'Spin a wheel to choose who answers next.'],
    ['pairs', 'users', 'Pairs & Groups', 'Examiner and candidate pairs, or random discussion groups.'],
    ['vocab', 'book', 'Vocabulary', 'Topic word sets as flashcards or a quick quiz. Add your own.']
  ];
  const ACTS = [
    ['speed', 'chat', 'Speed Dating', 'Two rows of partners. The outer row moves each round, with a question for every round.'],
    ['stations', 'rotate', 'Station Rotation', 'Groups rotate around skill stations on a timer, with a full rotation plan.'],
    ['gallery', 'frame', 'Gallery Walk', 'Groups move between posters or essays, take roles and leave feedback.']
  ];
  const tile =([k, ic, t, d], navy) => `<a class="tile ${navy ? 'navy' : ''}" href="#${k}">
      <span class="head-icon">${icon(ic)}</span><h3>${t}</h3><p>${d}</p>
      <span class="go">Open ${icon('arrow', 'sm')}</span></a>`;

  Kit.tool('home', {
    title: 'Home',
    render(root) {
      root.innerHTML = `
        <section class="hero">
          <div>
            <h1>Everything for an IELTS lesson, in one tab.</h1>
            <p>Timers, cue cards, band scores and classroom games. Free, no sign-in, and it keeps working without internet.</p>
            <div class="row"><a class="btn primary" href="#speaking">${icon('mic')} Start speaking practice</a><a class="btn" href="#timer">${icon('timer')} Open exam timer</a></div>
          </div>
          <div class="hero-figure" aria-hidden="true">
            <div class="hero-band"><b>7.5</b><span>Listening</span></div>
            <div class="hero-band"><b>7.0</b><span>Reading</span></div>
            <div class="hero-band"><b>6.5</b><span>Writing</span></div>
            <div class="hero-band hot"><b>7.0</b><span>Overall</span></div>
          </div>
        </section>
        <h2 class="section-title">Exam practice</h2>
        <div class="tiles">${TOOLS.map(t => tile(t)).join('')}</div>
        <h2 class="section-title">Classroom</h2>
        <div class="tiles three">${CLASS.map(t => tile(t, true)).join('')}</div>
        <h2 class="section-title">Activities</h2>
        <div class="tiles three">${ACTS.map(t => tile(t)).join('')}</div>`;
    }
  });
})();
