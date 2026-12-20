/**
 * Class of 1976-77 Golden Jubilee Trivia Game
 * Celebrates Sarath's birth on 31 December 1976 with verified India, UK & US
 * milestones from 1976-77, plus one-tap prompts to share funny Sarath memories in the RSVP.
 */
(() => {
  const root = document.getElementById('triviaCard');
  if (!root) return;

  const QUESTIONS = [
    {
      era: 'December 1976 (Sarath’s birth month)',
      prompt: 'Which iconic rock album, home to a song played at parties from Bangalore to London to Dallas, was released in December 1976?',
      options: ['Hotel California by the Eagles', 'Thriller by Michael Jackson', 'Rumours by Fleetwood Mac', 'Purple Rain by Prince'],
      answer: 0,
      fact: 'Released on 8 December 1976, just three weeks before Sarath was born on New Year’s Eve.'
    },
    {
      era: 'April 1976 (Tech history)',
      prompt: 'Which world-changing company was founded in a California garage in April 1976, eight months before Sarath arrived?',
      options: ['Microsoft', 'Apple Computer', 'Sony', 'IBM'],
      answer: 1,
      fact: 'Steve Jobs, Steve Wozniak, and Ronald Wayne founded Apple Computer on 1 April 1976.'
    },
    {
      era: 'January 1976 (UK & transatlantic)',
      prompt: 'Which legendary supersonic passenger jet flew its first commercial services from London and Paris in January 1976?',
      options: ['Boeing 747', 'Concorde', 'Airbus A380', 'Lockheed TriStar'],
      answer: 1,
      fact: 'British Airways and Air France launched Concorde commercial flights on 21 January 1976.'
    },
    {
      era: 'May 1977 (Indian cinema)',
      prompt: 'Which beloved Amitabh Bachchan blockbuster hit Indian theatres in May 1977 while baby Sarath was five months old?',
      options: ['Sholay', 'Amar Akbar Anthony', 'Deewaar', 'Don'],
      answer: 1,
      fact: 'Manmohan Desai’s Amar Akbar Anthony became the highest-grossing Indian film of 1977.'
    },
    {
      era: 'March 1977 (Cricket history)',
      prompt: 'In the March 1977 Centenary Test at the MCG, Australia beat England by the exact same margin as the very first Test in 1877. What was it?',
      options: ['12 runs', '45 runs', '1 wicket', '100 runs'],
      answer: 1,
      fact: 'Remarkably, Australia won both the 1877 inaugural Test and the 1977 Centenary Test by exactly 45 runs.'
    },
    {
      era: 'May 1977 (World cinema)',
      prompt: 'Which blockbuster sci-fi adventure premiered in May 1977 and defined Sarath’s generation?',
      options: ['E.T. the Extra-Terrestrial', 'Back to the Future', 'Star Wars', 'Jurassic Park'],
      answer: 2,
      fact: 'Star Wars opened on 25 May 1977 and went on to become a cultural phenomenon worldwide.'
    }
  ];

  const MEMORY_PROMPTS = [
    { label: 'Funniest trip story', starter: 'My funniest trip memory with Sarath: ' },
    { label: 'Classic Sarath one-liner', starter: 'A classic Sarath moment I will never forget: ' },
    { label: 'Throwback from the early days', starter: 'Throwback story with Sarath: ' }
  ];

  let idx = 0;
  let score = 0;
  let answered = false;

  function renderQuestion() {
    const q = QUESTIONS[idx];
    answered = false;

    root.innerHTML = '';

    const meta = document.createElement('div');
    meta.className = 'trivia__meta';
    meta.innerHTML = `<span>${q.era}</span><span class="tabular">Question ${idx + 1} of ${QUESTIONS.length}</span>`;

    const questionEl = document.createElement('h3');
    questionEl.className = 'trivia__question';
    questionEl.textContent = q.prompt;

    const list = document.createElement('div');
    list.className = 'trivia__options';

    const factEl = document.createElement('p');
    factEl.className = 'trivia__fact';
    factEl.setAttribute('aria-live', 'polite');

    const actions = document.createElement('div');
    actions.className = 'trivia__actions';

    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'btn';
    nextBtn.hidden = true;
    nextBtn.textContent = idx === QUESTIONS.length - 1 ? 'See my score' : 'Next question';
    nextBtn.addEventListener('click', () => {
      idx += 1;
      if (idx < QUESTIONS.length) renderQuestion();
      else renderSummary();
    });

    q.options.forEach((optText, optIndex) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'trivia__opt';
      btn.textContent = optText;
      btn.addEventListener('click', () => {
        if (answered) return;
        answered = true;
        const isCorrect = optIndex === q.answer;
        if (isCorrect) score += 1;

        Array.from(list.children).forEach((child, cIdx) => {
          child.disabled = true;
          if (cIdx === q.answer) child.classList.add('is-correct');
          else if (cIdx === optIndex && !isCorrect) child.classList.add('is-wrong');
        });

        factEl.textContent = `${isCorrect ? 'Spot on. ' : 'Close one. '}${q.fact}`;
        factEl.classList.add('is-visible');
        nextBtn.hidden = false;
        nextBtn.focus();
      });
      list.appendChild(btn);
    });

    actions.appendChild(nextBtn);
    root.append(meta, questionEl, list, factEl, actions);
  }

  function renderSummary() {
    root.innerHTML = '';

    let rank = 'Honorary 1976 Guest';
    if (score >= 5) rank = 'Class of 1976 Legend';
    else if (score >= 3) rank = 'Golden Jubilee Ace';

    const heading = document.createElement('h3');
    heading.className = 'trivia__question';
    heading.textContent = `${rank}: ${score} out of ${QUESTIONS.length}`;

    const copy = document.createElement('p');
    copy.className = 'trivia__fact is-visible';
    copy.textContent = 'Now add your own chapter: pick a prompt below to jump straight to the RSVP and share your funniest real moment with Sarath.';

    const promptRow = document.createElement('div');
    promptRow.className = 'trivia__prompts';

    MEMORY_PROMPTS.forEach((mp) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--festive';
      btn.textContent = mp.label;
      btn.addEventListener('click', () => {
        const toast = document.getElementById('birthdayToast');
        const rsvp = document.getElementById('video-tribute-section') || document.getElementById('rsvp');
        if (rsvp) rsvp.scrollIntoView({ behavior: 'smooth', block: 'start' });
        if (toast) {
          if (!toast.value.trim()) toast.value = mp.starter;
          setTimeout(() => {
            toast.focus();
            toast.setSelectionRange(toast.value.length, toast.value.length);
          }, 450);
        }
      });
      promptRow.appendChild(btn);
    });

    const footer = document.createElement('div');
    footer.className = 'trivia__actions';

    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className = 'btn btn--clear';
    replayBtn.textContent = 'Play again';
    replayBtn.addEventListener('click', () => {
      idx = 0;
      score = 0;
      renderQuestion();
    });

    footer.appendChild(replayBtn);
    root.append(heading, copy, promptRow, footer);

    if (typeof window.launchCelebrationConfetti === 'function') {
      window.launchCelebrationConfetti();
    }
  }

  renderQuestion();
})();
