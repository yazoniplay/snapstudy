(() => {
  const root = document.documentElement;
  const themeToggle = document.getElementById('themeToggle');
  const themeIcon = themeToggle?.querySelector('.theme-icon');

  const applyTheme = (theme) => {
    root.setAttribute('data-theme', theme);
    localStorage.setItem('snapstudy-theme', theme);
    if (themeIcon) themeIcon.textContent = theme === 'dark' ? '☀️' : '🌙';
  };

  applyTheme(localStorage.getItem('snapstudy-theme') || 'dark');
  themeToggle?.addEventListener('click', () => {
    applyTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
  });

  // Demo Tabs
  const tabs = document.querySelectorAll('.demo-tab');
  const panels = document.querySelectorAll('.demo-panel');
  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      tabs.forEach((t) => {
        const active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', String(active));
      });
      panels.forEach((p) => p.classList.toggle('active', p.dataset.panel === target));
    });
  });

  // XP Counter helper
  const xpCounter = document.getElementById('xpCounter');
  let xp = 120;
  const addXp = (amount) => {
    xp += amount;
    if (xpCounter) xpCounter.textContent = `${xp} XP`;
  };

  // Flashcard Flip
  const flashcard = document.getElementById('flashcard');
  let cardRewarded = false;
  const flipCard = () => {
    flashcard?.classList.toggle('flipped');
    if (!cardRewarded) {
      cardRewarded = true;
      addXp(15);
    }
  };
  flashcard?.addEventListener('click', flipCard);
  flashcard?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      flipCard();
    }
  });

  // Quiz Interaction
  const quizOpts = document.querySelectorAll('.quiz-opt');
  const quizFeedback = document.getElementById('quizFeedback');
  let quizAnswered = false;
  quizOpts.forEach((opt) => {
    opt.addEventListener('click', () => {
      if (quizAnswered) return;
      quizAnswered = true;
      const correct = opt.dataset.correct === 'true';
      opt.classList.add(correct ? 'correct' : 'wrong');
      quizOpts.forEach((btn) => {
        btn.disabled = true;
        if (btn.dataset.correct === 'true') btn.classList.add('correct');
      });
      if (quizFeedback) {
        quizFeedback.textContent = correct
          ? 'Correct! +25 XP — Transfer means using knowledge in a new context.'
          : 'Not quite — Transfer is the step for applying knowledge to new situations.';
      }
      if (correct) addXp(25);
    });
  });

  // Pricing Billing Cycle Toggle
  const billingBtns = document.querySelectorAll('.billing-btn');
  const amounts = document.querySelectorAll('.amount');
  billingBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const cycle = btn.dataset.cycle;
      billingBtns.forEach((b) => b.classList.toggle('active', b === btn));
      amounts.forEach((el) => {
        el.textContent = el.dataset[cycle] ?? el.textContent;
      });
    });
  });

  // Scroll Reveal
  const reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add('in'));
  }

  // Footer Year
  const year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
})();
