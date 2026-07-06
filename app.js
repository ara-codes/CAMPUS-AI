/* -------------------------------------------------------------
 * AuraStudy AI - Application Logic
 * Implements local storage persistence, theme switching, 
 * cognitive load scheduling, and a Pomodoro timer using Web Audio.
 * ------------------------------------------------------------- */

// App State
const state = {
  subjects: [],
  schedule: [],
  editingSubjectId: null,
  timer: {
    intervalId: null,
    totalSeconds: 0,
    secondsLeft: 0,
    isRunning: false,
    currentBlockIndex: null, // Index of active timeline block
    phase: 'idle', // 'study', 'break', 'idle'
  }
};

// Pomodoro / Interval Settings Mapping
const INTERVAL_SETTINGS = {
  pomodoro: { study: 25, break: 5 },
  ultradian: { study: 50, break: 10 },
  standard: { study: 45, break: 15 }
};

// -------------------------------------------------------------
// DOM Elements Selection
// -------------------------------------------------------------
const themeToggle = document.getElementById('theme-toggle');
const sunIcon = themeToggle.querySelector('.sun-icon');
const moonIcon = themeToggle.querySelector('.moon-icon');

const availableHoursInput = document.getElementById('available-hours');
const hoursDisplay = document.getElementById('hours-display');
const studyFocusSelect = document.getElementById('study-focus');
const studyMethodSelect = document.getElementById('study-method');

const subjectForm = document.getElementById('subject-form');
const subjectNameInput = document.getElementById('subject-name');
const subjectDifficultySelect = document.getElementById('subject-difficulty');
const subjectPrioritySelect = document.getElementById('subject-priority');
const daysToExamInput = document.getElementById('days-to-exam');
const subjectListContainer = document.getElementById('subject-list');
const generateBtn = document.getElementById('generate-schedule-btn');

const submitSubjectBtn = document.getElementById('submit-subject-btn');
const submitSubjectText = document.getElementById('submit-subject-text');
const formCardTitle = document.getElementById('form-card-title');

const welcomeCard = document.getElementById('welcome-card');
const loadingCard = document.getElementById('loading-card');
const scheduleCard = document.getElementById('schedule-card');
const scheduleTimeline = document.getElementById('schedule-timeline');

const timerCard = document.getElementById('timer-card');
const timerTitle = document.getElementById('timer-title');
const timerSubjectDisplay = document.getElementById('timer-subject-display');
const timerCountdown = document.getElementById('timer-countdown');
const timerPhaseBadge = document.getElementById('timer-phase-badge');
const timerProgressRing = document.getElementById('timer-progress-ring');
const timerPlayBtn = document.getElementById('timer-play-btn');
const timerPauseBtn = document.getElementById('timer-pause-btn');
const timerSkipBtn = document.getElementById('timer-skip-btn');
const timerResetBtn = document.getElementById('timer-reset-btn');

const printScheduleBtn = document.getElementById('print-schedule-btn');
const clearScheduleBtn = document.getElementById('clear-schedule-btn');

// Summary Display Elements
const summaryTotalHours = document.getElementById('summary-total-hours');
const summaryStudySlots = document.getElementById('summary-study-slots');
const summaryBreakSlots = document.getElementById('summary-break-slots');

// -------------------------------------------------------------
// 1. Theme Configuration & Persistence
// -------------------------------------------------------------
function initTheme() {
  const savedTheme = localStorage.getItem('aura-theme') || 'light';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeUI(savedTheme);
}

function updateThemeUI(theme) {
  if (theme === 'dark') {
    sunIcon.style.display = 'none';
    moonIcon.style.display = 'block';
  } else {
    sunIcon.style.display = 'block';
    moonIcon.style.display = 'none';
  }
}

themeToggle.addEventListener('click', () => {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('aura-theme', newTheme);
  updateThemeUI(newTheme);
});

// -------------------------------------------------------------
// 2. Range Input Live Value Updates
// -------------------------------------------------------------
availableHoursInput.addEventListener('input', (e) => {
  const val = parseFloat(e.target.value);
  hoursDisplay.textContent = `${val} hr${val > 1 ? 's' : ''}`;
});

// -------------------------------------------------------------
// 3. Subjects Management (CRUD)
// -------------------------------------------------------------
function saveSubjectsToStorage() {
  localStorage.setItem('aura-subjects', JSON.stringify(state.subjects));
}

function loadSubjectsFromStorage() {
  const stored = localStorage.getItem('aura-subjects');
  if (stored) {
    state.subjects = JSON.parse(stored);
  } else {
    // Prepopulate with modern sample data so it looks incredible out of the box
    state.subjects = [
      { id: '1', name: 'Advanced Physics (Electromagnetism)', difficulty: 'hard', priority: 'high', daysToExam: 3 },
      { id: '2', name: 'World History (Renaissance Era)', difficulty: 'easy', priority: 'medium', daysToExam: 10 },
      { id: '3', name: 'Calculus II (Taylor Series)', difficulty: 'hard', priority: 'medium', daysToExam: 5 }
    ];
    saveSubjectsToStorage();
  }
  renderSubjectList();
  updateGenerateButtonState();
}

function updateGenerateButtonState() {
  generateBtn.disabled = state.subjects.length === 0;
}

function renderSubjectList() {
  subjectListContainer.innerHTML = '';
  
  if (state.subjects.length === 0) {
    subjectListContainer.innerHTML = '<li class="empty-list-msg">No subjects added yet. Add at least one subject to start.</li>';
    return;
  }

  state.subjects.forEach(subject => {
    const li = document.createElement('li');
    li.className = 'subject-item';
    
    // Set appropriate badge colors based on properties
    const diffBadgeClass = subject.difficulty === 'hard' ? 'badge-danger' : (subject.difficulty === 'medium' ? 'badge-warning' : 'badge-primary');
    const prioBadgeClass = subject.priority === 'high' ? 'badge-danger' : (subject.priority === 'medium' ? 'badge-warning' : 'badge-secondary');
    
    li.innerHTML = `
      <div class="subject-info">
        <span class="subject-name-tag">${escapeHTML(subject.name)}</span>
        <div class="subject-badges">
          <span class="badge ${diffBadgeClass}">${subject.difficulty}</span>
          <span class="badge ${prioBadgeClass}">Prio: ${subject.priority}</span>
          <span class="badge badge-secondary">Exam: ${subject.daysToExam}d</span>
        </div>
      </div>
      <div class="subject-actions">
        <button class="btn-edit" data-id="${subject.id}" aria-label="Edit subject">
          <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
            <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
          </svg>
        </button>
        <button class="btn-delete" data-id="${subject.id}" aria-label="Remove subject">
          <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            <line x1="10" y1="11" x2="10" y2="17"></line>
            <line x1="14" y1="11" x2="14" y2="17"></line>
          </svg>
        </button>
      </div>
    `;
    subjectListContainer.appendChild(li);
  });

  // Attach delete handlers
  const deleteBtns = subjectListContainer.querySelectorAll('.btn-delete');
  deleteBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const subjectId = e.currentTarget.getAttribute('data-id');
      deleteSubject(subjectId);
    });
  });

  // Attach edit handlers
  const editBtns = subjectListContainer.querySelectorAll('.btn-edit');
  editBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const subjectId = e.currentTarget.getAttribute('data-id');
      startEditSubject(subjectId);
    });
  });
}

function startEditSubject(id) {
  const subject = state.subjects.find(s => s.id === id);
  if (!subject) return;

  state.editingSubjectId = id;
  
  // Fill inputs
  subjectNameInput.value = subject.name;
  subjectDifficultySelect.value = subject.difficulty;
  subjectPrioritySelect.value = subject.priority;
  daysToExamInput.value = subject.daysToExam;

  // Change UI to Edit mode
  formCardTitle.textContent = "2. Edit Subject";
  submitSubjectText.textContent = "Save Changes";
  
  // Change icon to a checkmark in the submit button
  submitSubjectBtn.querySelector('svg').innerHTML = `
    <polyline points="20 6 9 17 4 12"></polyline>
  `;
  
  // Focus name field
  subjectNameInput.focus();
}

function updateSubject(id, name, difficulty, priority, daysToExam) {
  const subject = state.subjects.find(s => s.id === id);
  if (subject) {
    subject.name = name;
    subject.difficulty = difficulty;
    subject.priority = priority;
    subject.daysToExam = parseInt(daysToExam, 10);
    saveSubjectsToStorage();
    renderSubjectList();
  }
}

function resetFormState() {
  state.editingSubjectId = null;
  subjectNameInput.value = '';
  daysToExamInput.value = '7';
  
  formCardTitle.textContent = "2. Add Subject";
  submitSubjectText.textContent = "Add Subject";
  
  // Restore original plus icon
  submitSubjectBtn.querySelector('svg').innerHTML = `
    <line x1="12" y1="5" x2="12" y2="19"></line>
    <line x1="5" y1="12" x2="19" y2="12"></line>
  `;
}

function addSubject(name, difficulty, priority, daysToExam) {
  const newSubject = {
    id: Date.now().toString(),
    name,
    difficulty,
    priority,
    daysToExam: parseInt(daysToExam, 10)
  };
  state.subjects.push(newSubject);
  saveSubjectsToStorage();
  renderSubjectList();
  updateGenerateButtonState();
}

function deleteSubject(id) {
  // If we are currently editing the deleted subject, reset the form
  if (state.editingSubjectId === id) {
    resetFormState();
  }
  state.subjects = state.subjects.filter(s => s.id !== id);
  saveSubjectsToStorage();
  renderSubjectList();
  updateGenerateButtonState();
}

subjectForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = subjectNameInput.value.trim();
  const difficulty = subjectDifficultySelect.value;
  const priority = subjectPrioritySelect.value;
  const daysToExam = daysToExamInput.value;

  if (name) {
    if (state.editingSubjectId) {
      updateSubject(state.editingSubjectId, name, difficulty, priority, daysToExam);
      resetFormState();
    } else {
      addSubject(name, difficulty, priority, daysToExam);
      subjectNameInput.value = '';
      daysToExamInput.value = '7';
    }
    subjectNameInput.focus();
  }
});

// Helper to escape HTML tags
function escapeHTML(str) {
  return str.replace(/[&<>'"]/g, 
    tag => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[tag] || tag)
  );
}

// -------------------------------------------------------------
// 4. Cognitive Load Scheduling Core Algorithm
// -------------------------------------------------------------
function generateDailySchedule() {
  const hoursBudget = parseFloat(availableHoursInput.value);
  const totalMinutesBudget = hoursBudget * 60;
  const method = studyMethodSelect.value;
  const focus = studyFocusSelect.value;
  
  const intervals = INTERVAL_SETTINGS[method] || INTERVAL_SETTINGS.pomodoro;
  const blockCycleTime = intervals.study + intervals.break; // e.g. 25 + 5 = 30 minutes
  
  // Calculate total number of cycles/blocks we can fit
  let numBlocks = Math.floor(totalMinutesBudget / blockCycleTime);
  if (numBlocks === 0) numBlocks = 1; // Always allocate at least 1 study block if budget is short

  // Step A: Weight subjects based on urgency, difficulty, and priority
  // Easy difficulty = 1.0, Med = 1.5, Hard = 2.2
  // Low priority = 1.0, Med = 1.5, High = 2.4
  // Urgency: <= 3 days = 2.5, <= 7 days = 1.8, else = 1.0
  const weightedSubjects = state.subjects.map(s => {
    const diffFactor = s.difficulty === 'hard' ? 2.2 : (s.difficulty === 'medium' ? 1.5 : 1.0);
    const prioFactor = s.priority === 'high' ? 2.4 : (s.priority === 'medium' ? 1.5 : 1.0);
    const urgencyFactor = s.daysToExam <= 3 ? 2.5 : (s.daysToExam <= 7 ? 1.8 : 1.0);
    const weight = diffFactor * prioFactor * urgencyFactor;
    return { ...s, weight };
  });

  // Sort descending by weight
  weightedSubjects.sort((a, b) => b.weight - a.weight);

  // Step B: Distribute study slots proportionally to weights, assuring at least 1 slot per subject
  let distributedSlots = [];
  
  // Ensure every subject gets at least 1 block if space allows
  let remainingSlotsCount = numBlocks;
  const minRequiredSlots = Math.min(weightedSubjects.length, numBlocks);

  for (let i = 0; i < minRequiredSlots; i++) {
    distributedSlots.push({ ...weightedSubjects[i] });
    remainingSlotsCount--;
  }

  // Proportional distribution of remaining slots
  if (remainingSlotsCount > 0) {
    const totalWeight = weightedSubjects.reduce((sum, s) => sum + s.weight, 0);
    
    // Distribute remaining blocks proportionally
    const allocations = weightedSubjects.map(s => {
      return {
        subject: s,
        idealCount: (s.weight / totalWeight) * remainingSlotsCount
      };
    });

    // Floor values first
    allocations.forEach(alloc => {
      const count = Math.floor(alloc.idealCount);
      for (let j = 0; j < count; j++) {
        distributedSlots.push({ ...alloc.subject });
        remainingSlotsCount--;
      }
      alloc.remainder = alloc.idealCount - count;
    });

    // Distribute any remainder slots sorted by highest remainder
    allocations.sort((a, b) => b.remainder - a.remainder);
    for (let i = 0; i < remainingSlotsCount; i++) {
      if (allocations[i]) {
        distributedSlots.push({ ...allocations[i].subject });
      }
    }
  }

  // Step C: Cognitive Load Balancing (Interleaving Difficulties)
  // To avoid mental fatigue, we interleave hard, medium, and easy tasks.
  const hardPool = distributedSlots.filter(s => s.difficulty === 'hard');
  const mediumPool = distributedSlots.filter(s => s.difficulty === 'medium');
  const easyPool = distributedSlots.filter(s => s.difficulty === 'easy');
  
  const balancedSlots = [];
  
  // We weave them together: Hard, Easy, Medium, Hard, Easy, Medium...
  const totalLength = distributedSlots.length;
  for (let i = 0; i < totalLength; i++) {
    if (hardPool.length > 0 && i % 3 === 0) {
      balancedSlots.push(hardPool.pop());
    } else if (easyPool.length > 0 && i % 3 === 1) {
      balancedSlots.push(easyPool.pop());
    } else if (mediumPool.length > 0) {
      balancedSlots.push(mediumPool.pop());
    } else {
      // Fallback if one pool runs dry
      const fallback = hardPool.pop() || mediumPool.pop() || easyPool.pop();
      if (fallback) balancedSlots.push(fallback);
    }
  }

  // Step D: Construct timeline objects (alternating study blocks & breaks)
  const timeline = [];
  let currentMinutes = 9 * 60; // Start daily study schedule at 9:00 AM

  balancedSlots.forEach((subject, index) => {
    // 1. Study block
    const startTimeStr = minutesToTimeString(currentMinutes);
    const studyDuration = intervals.study;
    currentMinutes += studyDuration;
    const endTimeStr = minutesToTimeString(currentMinutes);

    timeline.push({
      type: 'study',
      id: `block-${index}`,
      subjectName: subject.name,
      difficulty: subject.difficulty,
      startTime: startTimeStr,
      endTime: endTimeStr,
      duration: studyDuration,
      completed: false,
      tasks: getCognitiveTasks(subject.difficulty, focus).map((t, tIdx) => ({ id: `task-${index}-${tIdx}`, text: t, completed: false }))
    });

    // 2. Break block (omit after the last study session)
    if (index < balancedSlots.length - 1) {
      const breakStartStr = minutesToTimeString(currentMinutes);
      const breakDuration = intervals.break;
      currentMinutes += breakDuration;
      const breakEndStr = minutesToTimeString(currentMinutes);

      timeline.push({
        type: 'break',
        id: `break-${index}`,
        startTime: breakStartStr,
        endTime: breakEndStr,
        duration: breakDuration,
        completed: false,
        tasks: ["Hydrate & drink water", "Stretch and stand up", "Rest your eyes, look away from screens"].map((t, tIdx) => ({ id: `break-${index}-${tIdx}`, text: t, completed: false }))
      });
    }
  });

  // Calculate if there's any remaining minutes in the budget, insert a minor checkout/review block
  const distributedMinutes = balancedSlots.length * blockCycleTime - (balancedSlots.length > 0 ? intervals.break : 0);
  const leftover = totalMinutesBudget - distributedMinutes;
  
  if (leftover >= 10) {
    const startStr = minutesToTimeString(currentMinutes);
    currentMinutes += leftover;
    const endStr = minutesToTimeString(currentMinutes);

    timeline.push({
      type: 'study',
      id: 'block-wrapup',
      subjectName: 'Reflection & Review',
      difficulty: 'easy',
      startTime: startStr,
      endTime: endStr,
      duration: leftover,
      completed: false,
      tasks: ["Review today's checklist", "Note down key learnings", "Draft a quick priority list for tomorrow"].map((t, tIdx) => ({ id: `wrapup-${tIdx}`, text: t, completed: false }))
    });
  }

  return timeline;
}

// Convert minutes from midnight (e.g. 540 = 9:00 AM) to formatted time string
function minutesToTimeString(totalMin) {
  const hrs = Math.floor(totalMin / 60) % 24;
  const mins = Math.floor(totalMin % 60);
  const ampm = hrs >= 12 ? 'PM' : 'AM';
  const displayHrs = hrs % 12 === 0 ? 12 : hrs % 12;
  const displayMins = mins < 10 ? '0' + mins : mins;
  return `${displayHrs}:${displayMins} ${ampm}`;
}

// Generate evidence-based learning science tasks depending on subject difficulty
function getCognitiveTasks(difficulty, focusMode) {
  const baseTasks = {
    easy: [
      "Review core summaries / notes (Spaced Practice)",
      "Create 3 quick flashcards",
      "Explain the main concept out loud to yourself"
    ],
    medium: [
      "Work through 3 intermediate practice questions",
      "Do a blurting session: write down everything you remember, then check gaps",
      "Summarize the most challenging formula or connection in one paragraph"
    ],
    hard: [
      "Tackle high-difficulty problem sets / review mistakes",
      "Apply the Feynman Technique: outline as if teaching to a child",
      "Synthesize core ideas into a custom mind-map or table chart"
    ]
  };

  const tasks = [...(baseTasks[difficulty] || baseTasks.medium)];

  // Inject focus overrides
  if (focusMode === 'exam-prep') {
    tasks.unshift("⚠️ Solve timed exam-level practice questions");
  } else if (focusMode === 'deep-work') {
    tasks.unshift("🧠 Focus on deep conceptual reading (no multi-tasking)");
  }

  return tasks;
}

// -------------------------------------------------------------
// 5. Loading Simulator & View Transition
// -------------------------------------------------------------
generateBtn.addEventListener('click', () => {
  // Reset active timer if running to prevent overlays
  resetTimer();

  // Hide static cards
  welcomeCard.style.display = 'none';
  scheduleCard.style.display = 'none';
  timerCard.style.display = 'none';
  
  // Show loading
  loadingCard.style.display = 'flex';
  
  const steps = [
    { id: 'step-1', duration: 300 },
    { id: 'step-2', duration: 300 },
    { id: 'step-3', duration: 300 }
  ];

  // Pipeline animation sequencing
  document.querySelectorAll('.pipeline-step').forEach(el => el.className = 'pipeline-step');
  
  let currentDelay = 0;
  
  steps.forEach((step, idx) => {
    setTimeout(() => {
      const stepEl = document.getElementById(step.id);
      if (stepEl) {
        stepEl.classList.add('active');
        if (idx > 0) {
          const prevEl = document.getElementById(steps[idx - 1].id);
          prevEl.className = 'pipeline-step completed';
        }
      }
    }, currentDelay);
    currentDelay += step.duration;
  });

  // Finish Loading, generate and render
  setTimeout(() => {
    const finalStep = document.getElementById(steps[steps.length - 1].id);
    if (finalStep) finalStep.className = 'pipeline-step completed';
    
    // Execute scheduler logic
    state.schedule = generateDailySchedule();
    
    // Hide loader & Show timeline results
    loadingCard.style.display = 'none';
    scheduleCard.style.display = 'block';
    
    renderSchedule();
    
    // Scroll output card smoothly into view
    scheduleCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    
  }, currentDelay + 200);
});

// -------------------------------------------------------------
// 6. Schedule Timeline Renderer
// -------------------------------------------------------------
function renderSchedule() {
  scheduleTimeline.innerHTML = '';
  
  let totalStudyMinutes = 0;
  let totalBreakMinutes = 0;
  let studySlotsCount = 0;
  let breakSlotsCount = 0;

  state.schedule.forEach((block, idx) => {
    if (block.type === 'study') {
      totalStudyMinutes += block.duration;
      studySlotsCount++;
    } else {
      totalBreakMinutes += block.duration;
      breakSlotsCount++;
    }

    const blockDiv = document.createElement('div');
    blockDiv.className = `timeline-block ${block.type} ${block.completed ? 'completed' : ''}`;
    blockDiv.id = `timeline-node-${block.id}`;
    
    // Bullet
    const bullet = document.createElement('div');
    bullet.className = 'timeline-bullet-indicator';
    blockDiv.appendChild(bullet);
    
    // Card
    const card = document.createElement('div');
    card.className = 'timeline-card';
    
    // Time Band
    const timeBand = document.createElement('div');
    timeBand.className = 'timeline-time-band';
    timeBand.innerHTML = `
      <span class="time-start">${block.startTime.split(' ')[0]}</span>
      <span class="time-duration">${block.duration} mins</span>
    `;
    card.appendChild(timeBand);
    
    // Content area
    const contentArea = document.createElement('div');
    contentArea.className = 'timeline-content-area';
    
    const mainInfo = document.createElement('div');
    mainInfo.className = 'timeline-main-info';
    
    // Title row
    const titleRow = document.createElement('div');
    titleRow.className = 'timeline-title-row';
    
    const title = document.createElement('span');
    title.className = 'timeline-block-title';
    title.textContent = block.type === 'study' ? block.subjectName : 'Rest & Refresh';
    titleRow.appendChild(title);
    
    if (block.type === 'study') {
      const difficultyBadge = document.createElement('span');
      const badgeClass = block.difficulty === 'hard' ? 'badge-danger' : (block.difficulty === 'medium' ? 'badge-warning' : 'badge-primary');
      difficultyBadge.className = `badge ${badgeClass}`;
      difficultyBadge.textContent = block.difficulty;
      titleRow.appendChild(difficultyBadge);
    }
    
    mainInfo.appendChild(titleRow);
    
    // Tasks checklist
    const tasksContainer = document.createElement('div');
    tasksContainer.className = 'timeline-task-description';
    
    const taskUl = document.createElement('ul');
    taskUl.className = 'task-checklist';
    
    block.tasks.forEach((taskObj) => {
      const taskLi = document.createElement('li');
      taskLi.className = `task-checklist-item ${taskObj.completed ? 'checked' : ''}`;
      
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.className = 'task-checklist-input';
      checkbox.checked = taskObj.completed;
      checkbox.setAttribute('data-task-id', taskObj.id);
      checkbox.setAttribute('aria-label', `Mark task "${taskObj.text}" as completed`);
      
      const span = document.createElement('span');
      span.textContent = taskObj.text;
      
      taskLi.appendChild(checkbox);
      taskLi.appendChild(span);
      
      // Prevent click bubble to toggle parent block
      checkbox.addEventListener('click', (e) => {
        e.stopPropagation();
      });
      checkbox.addEventListener('change', (e) => {
        toggleSubTaskCompleted(block.id, taskObj.id, e.target.checked);
      });
      
      taskLi.addEventListener('click', (e) => {
        if (e.target !== checkbox) {
          checkbox.checked = !checkbox.checked;
          toggleSubTaskCompleted(block.id, taskObj.id, checkbox.checked);
        }
      });
      
      taskUl.appendChild(taskLi);
    });
    
    tasksContainer.appendChild(taskUl);
    mainInfo.appendChild(tasksContainer);
    contentArea.appendChild(mainInfo);
    
    // Interactive checklist controls
    const interactiveArea = document.createElement('div');
    interactiveArea.className = 'timeline-interactive-area';
    
    // Completed Checkbox
    const label = document.createElement('label');
    label.className = 'checkbox-container';
    label.innerHTML = `
      Done
      <input type="checkbox" ${block.completed ? 'checked' : ''} data-id="${block.id}">
      <span class="checkmark"></span>
    `;
    interactiveArea.appendChild(label);
    
    // Play button to run this block in the timer
    const playBtn = document.createElement('button');
    playBtn.className = 'btn btn-secondary btn-icon btn-play-block';
    playBtn.setAttribute('data-id', block.id);
    playBtn.setAttribute('aria-label', 'Study this block in Pomodoro timer');
    playBtn.innerHTML = `
      <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="10"></circle>
        <polygon points="10 8 16 12 10 16 10 8"></polygon>
      </svg>
    `;
    interactiveArea.appendChild(playBtn);
    
    contentArea.appendChild(interactiveArea);
    card.appendChild(contentArea);
    blockDiv.appendChild(card);
    
    scheduleTimeline.appendChild(blockDiv);
  });
  
  // Update dashboard metrics
  const totalHrs = (totalStudyMinutes + totalBreakMinutes) / 60;
  summaryTotalHours.textContent = `${totalHrs.toFixed(1)} Hour${totalHrs > 1 ? 's' : ''}`;
  summaryStudySlots.textContent = `${studySlotsCount} block${studySlotsCount > 1 ? 's' : ''}`;
  summaryBreakSlots.textContent = `${breakSlotsCount} break${breakSlotsCount > 1 ? 's' : ''}`;
  
  // Attach listeners to Checkboxes
  const checkboxes = scheduleTimeline.querySelectorAll('input[type="checkbox"][data-id]');
  checkboxes.forEach(box => {
    box.addEventListener('change', (e) => {
      const blockId = e.target.getAttribute('data-id');
      toggleBlockCompleted(blockId, e.target.checked);
    });
  });
  
  // Attach listeners to Block Play buttons
  const playBtns = scheduleTimeline.querySelectorAll('.btn-play-block');
  playBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      const blockId = e.currentTarget.getAttribute('data-id');
      loadBlockIntoTimer(blockId);
    });
  });
}

function toggleBlockCompleted(blockId, isCompleted) {
  const block = state.schedule.find(b => b.id === blockId);
  if (block) {
    block.completed = isCompleted;
    
    // Toggle completed class visually
    const node = document.getElementById(`timeline-node-${blockId}`);
    if (node) {
      if (isCompleted) {
        node.classList.add('completed');
      } else {
        node.classList.remove('completed');
      }
      
      // Sync sub-tasks
      block.tasks.forEach(t => {
        if (t.completed !== isCompleted) {
          t.completed = isCompleted;
          
          const checkboxEl = node.querySelector(`input[data-task-id="${t.id}"]`);
          if (checkboxEl) {
            checkboxEl.checked = isCompleted;
            const li = checkboxEl.closest('li');
            if (li) {
              if (isCompleted) {
                li.classList.add('checked');
              } else {
                li.classList.remove('checked');
              }
            }
          }
        }
      });
    }
  }
}

function toggleSubTaskCompleted(blockId, taskId, isCompleted) {
  const block = state.schedule.find(b => b.id === blockId);
  if (block) {
    const task = block.tasks.find(t => t.id === taskId);
    if (task) {
      task.completed = isCompleted;
      
      const node = document.getElementById(`timeline-node-${blockId}`);
      if (node) {
        const checkboxEl = node.querySelector(`input[data-task-id="${taskId}"]`);
        if (checkboxEl) {
          checkboxEl.checked = isCompleted;
          const li = checkboxEl.closest('li');
          if (li) {
            if (isCompleted) {
              li.classList.add('checked');
            } else {
              li.classList.remove('checked');
            }
          }
        }
      }
      
      // Parent auto-checking logic
      const allDone = block.tasks.every(t => t.completed);
      if (allDone !== block.completed) {
        block.completed = allDone;
        const parentNode = document.getElementById(`timeline-node-${blockId}`);
        if (parentNode) {
          if (allDone) {
            parentNode.classList.add('completed');
          } else {
            parentNode.classList.remove('completed');
          }
        }
        const parentCheckbox = scheduleTimeline.querySelector(`input[type="checkbox"][data-id="${blockId}"]`);
        if (parentCheckbox) {
          parentCheckbox.checked = allDone;
        }
      }
    }
  }
}

// -------------------------------------------------------------
// 7. Interactive Pomodoro Study Timer Controller
// -------------------------------------------------------------
function loadBlockIntoTimer(blockId) {
  const blockIndex = state.schedule.findIndex(b => b.id === blockId);
  if (blockIndex === -1) return;
  
  const block = state.schedule[blockIndex];
  
  // Stop existing timer
  resetTimer();
  
  // Configure state timer
  state.timer.currentBlockIndex = blockIndex;
  state.timer.phase = block.type;
  state.timer.totalSeconds = block.duration * 60;
  state.timer.secondsLeft = state.timer.totalSeconds;
  
  // Render timer UI values
  timerSubjectDisplay.textContent = block.type === 'study' ? block.subjectName : 'Resting Interval';
  timerPhaseBadge.textContent = block.type.toUpperCase();
  
  if (block.type === 'study') {
    timerPhaseBadge.className = 'badge badge-primary';
    timerTitle.textContent = 'Active Study Session';
  } else {
    timerPhaseBadge.className = 'badge badge-secondary';
    timerTitle.textContent = 'Break Period';
  }
  
  // Set timeline highlights
  document.querySelectorAll('.timeline-block').forEach(n => n.classList.remove('active'));
  const activeNode = document.getElementById(`timeline-node-${blockId}`);
  if (activeNode) activeNode.classList.add('active');
  
  updateTimerText();
  updateProgressRing();
  
  // Show timer card
  timerCard.style.display = 'block';
  timerCard.scrollIntoView({ behavior: 'smooth', block: 'end' });
  
  // Auto-play the timer upon clicking study
  startTimer();
}

// Shared AudioContext to comply with modern browser autoplay safety policies
let audioCtx = null;

function ensureAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

function startTimer() {
  if (state.timer.isRunning) return;
  
  ensureAudioContext();
  
  state.timer.isRunning = true;
  timerPlayBtn.style.display = 'none';
  timerPauseBtn.style.display = 'flex';
  
  // Calculate end timestamp
  state.timer.endTime = Date.now() + state.timer.secondsLeft * 1000;
  
  state.timer.intervalId = setInterval(() => {
    const now = Date.now();
    const remaining = Math.max(0, Math.round((state.timer.endTime - now) / 1000));
    
    state.timer.secondsLeft = remaining;
    
    updateTimerText();
    updateProgressRing();
    
    if (state.timer.secondsLeft <= 0) {
      handleTimerCompletion();
    }
  }, 250); // Checks multiple times per second for high accuracy
}

function pauseTimer() {
  if (!state.timer.isRunning) return;
  
  state.timer.isRunning = false;
  clearInterval(state.timer.intervalId);
  timerPlayBtn.style.display = 'flex';
  timerPauseBtn.style.display = 'none';
}

function skipTimer() {
  // Move forward to the next block in schedule if available
  const nextIdx = state.timer.currentBlockIndex + 1;
  if (nextIdx < state.schedule.length) {
    const nextBlock = state.schedule[nextIdx];
    loadBlockIntoTimer(nextBlock.id);
  } else {
    // End of daily schedule
    resetTimer();
    timerCard.style.display = 'none';
    alert("🎉 Fantastic! You have completed all study blocks for today!");
  }
}

function resetTimer() {
  state.timer.isRunning = false;
  clearInterval(state.timer.intervalId);
  state.timer.secondsLeft = state.timer.totalSeconds;
  
  timerPlayBtn.style.display = 'flex';
  timerPauseBtn.style.display = 'none';
  
  updateTimerText();
  updateProgressRing();
}

function updateTimerText() {
  const m = Math.floor(state.timer.secondsLeft / 60);
  const s = state.timer.secondsLeft % 60;
  const minStr = m < 10 ? '0' + m : m;
  const secStr = s < 10 ? '0' + s : s;
  timerCountdown.textContent = `${minStr}:${secStr}`;
}

function updateProgressRing() {
  const radius = 54;
  const circumference = 2 * Math.PI * radius; // ~339.292
  
  // Ratio of time elapsed
  const progressRatio = state.timer.totalSeconds > 0 
    ? (state.timer.totalSeconds - state.timer.secondsLeft) / state.timer.totalSeconds 
    : 0;
    
  const offset = circumference - (progressRatio * circumference);
  timerProgressRing.style.strokeDashoffset = offset;
}

function handleTimerCompletion() {
  pauseTimer();
  playChime();
  
  const currentBlock = state.schedule[state.timer.currentBlockIndex];
  
  if (currentBlock.type === 'study') {
    // Automatically check off completed study sessions
    toggleBlockCompleted(currentBlock.id, true);
    
    // Update checkbox on timeline UI
    const checkbox = scheduleTimeline.querySelector(`input[type="checkbox"][data-id="${currentBlock.id}"]`);
    if (checkbox) checkbox.checked = true;
  }
  
  // Delay slightly to allow chime to play, then skip
  setTimeout(() => {
    skipTimer();
  }, 1200);
}

// Play synthetic beep double-chime using Web Audio API
function playChime() {
  try {
    ensureAudioContext();
    const ctx = audioCtx;
    
    // Tone 1
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    gain1.gain.setValueAtTime(0.08, ctx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start();
    osc1.stop(ctx.currentTime + 0.4);
    
    // Tone 2 (offset)
    setTimeout(() => {
      if (ctx.state === 'suspended') ctx.resume();
      
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(880.00, ctx.currentTime); // A5
      gain2.gain.setValueAtTime(0.08, ctx.currentTime);
      gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start();
      osc2.stop(ctx.currentTime + 0.5);
    }, 120);
  } catch (e) {
    console.warn("Web Audio API not allowed or supported by browser", e);
  }
}

// Hook Controls
timerPlayBtn.addEventListener('click', startTimer);
timerPauseBtn.addEventListener('click', pauseTimer);
timerSkipBtn.addEventListener('click', skipTimer);
timerResetBtn.addEventListener('click', resetTimer);

// -------------------------------------------------------------
// 8. Print and Clear Actions
// -------------------------------------------------------------
printScheduleBtn.addEventListener('click', () => {
  window.print();
});

clearScheduleBtn.addEventListener('click', () => {
  if (confirm("Are you sure you want to clear your current plan and reset inputs?")) {
    resetTimer();
    state.schedule = [];
    
    // Clear display
    scheduleTimeline.innerHTML = '';
    scheduleCard.style.display = 'none';
    timerCard.style.display = 'none';
    
    // Restore welcome hero card
    welcomeCard.style.display = 'block';
    
    // Scroll back to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
});

// Initialize State
initTheme();
loadSubjectsFromStorage();
updateTimerText();
updateProgressRing();
