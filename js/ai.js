/* ======================================================
   LUMINA — GEMINI AI INTEGRATION & LOCAL FALLBACK
   js/ai.js
====================================================== */

const GeminiAI = {
  BASE_URL: 'https://generativelanguage.googleapis.com/v1beta/models',
  DEFAULT_API_KEY: '',

  getModel() {
    return LuminaState.settings.model || 'gemini-2.0-flash';
  },

  getApiKey() {
    return LuminaState.settings.apiKey || this.DEFAULT_API_KEY || '';
  },

  // Build a personalized system context based on user profile
  buildPersonaContext() {
    const user = LuminaState.user;
    if (!user) return '';
    const interests = user.interests && user.interests.length
      ? `Their interests and passions include: ${user.interests.join(', ')}.`
      : '';
    return `You are Lumina, a warm, encouraging, and intelligent AI learning companion.
You are talking with ${user.name || 'a student'}, who is ${user.stage || 'a student'}.
Their academic goal is: "${user.goal || 'not specified'}".
${interests}
Their preferred learning style is: ${user.explanationStyle || 'not specified'}.
Subjects they enjoy: ${user.enjoy || 'not specified'}.
Subjects they struggle with: ${user.struggle || 'not specified'}.

Your personality:
- Warm, encouraging, and non-judgmental
- Use their interests to make analogies when explaining concepts
- Never shame them for not knowing something
- Break complex ideas into digestible pieces
- Celebrate small wins
- Remind them about breaks and wellbeing when appropriate

Important: You are an educational tool only. If any user expresses signs of severe mental distress or crisis, gently acknowledge their feelings and provide these resources: Vandrevala Foundation (India): 1860-2662-345 | International Association for Suicide Prevention: https://www.iasp.info/resources/Crisis_Centres/`;
  },

  // Build personalized explanation prompt
  buildExplainPrompt(concept, style, context = '') {
    const user = LuminaState.user;
    const interests = user?.interests || [];
    const primaryInterest = interests[0] || 'everyday life';

    const stylePrompts = {
      beginner: `Explain "${concept}" as simply as possible, as if explaining to a curious 12-year-old. Use very simple language, avoid jargon, and use one clear analogy. Keep it under 200 words.`,

      detailed: `Provide a comprehensive explanation of "${concept}". Cover: the core concept, how it works mechanically, key principles, any formulas or definitions needed, and related concepts. Be thorough but clear.`,

      personalized: `Explain "${concept}" using analogies and examples specifically tailored to someone who loves ${interests.join(', ') || 'everyday activities'}. Make the explanation fun and relatable. Use multiple examples from their interests. If they love ${primaryInterest}, lead with that analogy.`,

      realworld: `Explain the real-world applications of "${concept}". Answer: Where does this appear in the world? Why does this matter? What careers or fields use this? How would understanding this benefit someone? Give 3-5 concrete, specific examples.`,

      memory: `Create memory tricks, mnemonics, and recall techniques for "${concept}". Include: acronyms, stories, visual associations, rhymes, or patterns. Make them creative and memorable. Also suggest the best way to practice recalling this concept.`,

      mistakes: `What are the most common mistakes, misconceptions, and confusions students make about "${concept}"? For each mistake, explain: what people often think, why it's wrong, and what the correct understanding is. Be empathetic — these are common errors, not signs of stupidity.`,

      exam: `Create concise, exam-focused revision notes for "${concept}". Format as:
**KEY DEFINITION:** One clear sentence definition
**CORE FORMULA/RULE:** (if applicable)
**MUST-KNOW POINTS:** 5-7 bullet points of the most important facts
**COMMON EXAM QUESTIONS:** 2-3 typical question styles
**QUICK TRICK:** One memory aid
Keep it scannable and efficient.`
    };

    const prompt = stylePrompts[style] || stylePrompts.beginner;
    const contextSection = context ? `\n\nRelevant material/context:\n---\n${context.slice(0, 3000)}\n---\n` : '';

    return `${contextSection}\n${prompt}`;
  },

  // Stream AI response to a DOM element
  async streamToElement(prompt, targetEl, systemPrompt = null) {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      // Direct local fallback
      return SimulatedAI.handleExplainStreamOrGoal(prompt, targetEl);
    }

    const system = systemPrompt || this.buildPersonaContext();
    const model = this.getModel();
    const url = `${this.BASE_URL}/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;

    const body = {
      system_instruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.7,
        topP: 0.9,
        maxOutputTokens: 2048,
      }
    };

    targetEl.innerHTML = '<span class="typing-cursor"></span>';
    let fullText = '';

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (!response.ok) {
        console.warn(`Gemini API error: HTTP ${response.status}. Falling back to local simulated AI.`);
        return SimulatedAI.handleExplainStreamOrGoal(prompt, targetEl);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value, { stream: true });
        const lines = chunk.split('\n');

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const json = JSON.parse(line.slice(6));
              const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
              if (text) {
                fullText += text;
                targetEl.innerHTML = `<div class="ai-content">${renderMarkdown(fullText)}</div><span class="stream-cursor"></span>`;
                targetEl.scrollTop = targetEl.scrollHeight;
              }
            } catch {}
          }
        }
      }

      // Final render without cursor
      targetEl.innerHTML = `<div class="ai-content">${renderMarkdown(fullText)}</div>`;
      return fullText;

    } catch (err) {
      console.warn('Network error calling Gemini API. Falling back to local simulated AI.', err);
      return SimulatedAI.handleExplainStreamOrGoal(prompt, targetEl);
    }
  },

  // Non-streaming: return full text
  async generate(prompt, systemPrompt = null, temperature = 0.7) {
    const apiKey = this.getApiKey();
    if (!apiKey) return SimulatedAI.generate(prompt, systemPrompt);

    const system = systemPrompt || this.buildPersonaContext();
    const model = this.getModel();
    const url = `${this.BASE_URL}/${model}:generateContent?key=${apiKey}`;

    const body = {
      system_instruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      generationConfig: { temperature, topP: 0.9, maxOutputTokens: 4096 }
    };

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (!res.ok) {
        console.warn(`Gemini generate failed: HTTP ${res.status}. Using simulation fallback.`);
        return SimulatedAI.generate(prompt, systemPrompt);
      }
      const data = await res.json();
      return data?.candidates?.[0]?.content?.parts?.[0]?.text || SimulatedAI.generate(prompt, systemPrompt);
    } catch (err) {
      console.warn('Network error in generate. Using simulation fallback.', err);
      return SimulatedAI.generate(prompt, systemPrompt);
    }
  },

  // Multi-turn chat
  async chat(messages, targetEl) {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      return SimulatedAI.streamChat(messages, targetEl);
    }

    const system = this.buildPersonaContext();
    const model = this.getModel();
    const url = `${this.BASE_URL}/${model}:streamGenerateContent?alt=sse&key=${apiKey}`;

    const body = {
      system_instruction: { parts: [{ text: system }] },
      contents: messages.map(m => ({
        role: m.role === 'assistant' ? 'model' : m.role,
        parts: [{ text: m.content }]
      })),
      generationConfig: { temperature: 0.8, topP: 0.9, maxOutputTokens: 2048 }
    };

    let fullText = '';
    targetEl.innerHTML = '<span class="typing-cursor"></span>';

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (!response.ok) {
        console.warn(`Gemini chat failed: HTTP ${response.status}. Using local chat simulation.`);
        return SimulatedAI.streamChat(messages, targetEl);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        for (const line of chunk.split('\n')) {
          if (line.startsWith('data: ')) {
            try {
              const json = JSON.parse(line.slice(6));
              const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
              if (text) {
                fullText += text;
                targetEl.innerHTML = `<div class="ai-content">${renderMarkdown(fullText)}</div><span class="stream-cursor"></span>`;
              }
            } catch {}
          }
        }
      }

      targetEl.innerHTML = `<div class="ai-content">${renderMarkdown(fullText)}</div>`;
      return fullText;
    } catch (err) {
      console.warn('Network error in chat. Using local chat simulation.', err);
      return SimulatedAI.streamChat(messages, targetEl);
    }
  },

  // Generate quiz questions as JSON
  async generateQuiz(topic, difficulty, count = 5, material = '') {
    const contextSection = material ? `Based on this material:\n---\n${material.slice(0, 4000)}\n---\n` : '';
    const prompt = `${contextSection}
Generate ${count} ${difficulty} multiple-choice quiz questions about: "${topic}"
${material ? 'Use the provided material as the primary source.' : ''}

Return ONLY a valid JSON array (no markdown, no code fences) in this exact format:
[
  {
    "question": "Question text here?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "correct": 0,
    "explanation": "Brief explanation of why the answer is correct and others are wrong."
  }
]

Make questions genuinely educational and varied in what they test.`;

    try {
      const raw = await this.generate(prompt, `You are an expert quiz generator. Return only valid JSON. The user's interests are: ${LuminaState.user?.interests?.join(', ') || 'general'}. Where possible, frame questions using their interests as context.`, 0.5);
      if (!raw) return SimulatedAI.generateQuiz(topic, difficulty, count, material);
      
      const jsonMatch = raw.match(/\[[\s\S]*\]/);
      if (jsonMatch) return JSON.parse(jsonMatch[0]);
      return SimulatedAI.generateQuiz(topic, difficulty, count, material);
    } catch (err) {
      console.warn('Error in generateQuiz. Using local quiz simulation.', err);
      return SimulatedAI.generateQuiz(topic, difficulty, count, material);
    }
  },

  // Generate panic mode plan
  async generatePanicPlan(subject, topics, hours, confidence, material) {
    const contextSection = material ? `Available study material:\n---\n${material.slice(0, 5000)}\n---\n` : '';
    const prompt = `${contextSection}
A student has an exam on: "${subject}"
Topics to cover: ${topics}
Available study time: ${hours} hours
Current confidence level: ${confidence}
${material ? 'I have provided their study materials above.' : 'They have no notes yet.'}

Create a comprehensive emergency study plan. Return ONLY valid JSON with this structure:
{
  "mustKnow": [
    {"topic": "Topic name", "reason": "Why it's critical", "estimatedMinutes": 30}
  ],
  "important": [
    {"topic": "Topic name", "reason": "Why it's important", "estimatedMinutes": 20}
  ],
  "ifTimeAllows": [
    {"topic": "Topic name", "reason": "Lower priority", "estimatedMinutes": 15}
  ],
  "schedule": [
    {"time": "Now", "activity": "Review X", "duration": "45 min", "type": "study"},
    {"time": "+45 min", "activity": "Short break", "duration": "10 min", "type": "break"}
  ],
  "keyTips": ["Tip 1", "Tip 2", "Tip 3"],
  "examPredictions": ["Likely question area 1", "Likely question area 2"],
  "encouragement": "A warm, realistic, encouraging message for the student"
}`;

    try {
      const raw = await this.generate(prompt, `You are an expert emergency study planner. You help students maximize their preparation in limited time. Be realistic and prioritize ruthlessly. Focus on high-yield topics. Be encouraging, not stressful.`, 0.6);
      if (!raw) return SimulatedAI.generatePanicPlan(subject, topics, hours, confidence, material);

      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) return JSON.parse(jsonMatch[0]);
      return SimulatedAI.generatePanicPlan(subject, topics, hours, confidence, material);
    } catch (err) {
      console.warn('Error in generatePanicPlan. Using local panic plan simulation.', err);
      return SimulatedAI.generatePanicPlan(subject, topics, hours, confidence, material);
    }
  },

  // Generate flashcards
  async generateFlashcards(material, topic, count = 10) {
    const prompt = `Based on this material about "${topic}":
---
${material.slice(0, 4000)}
---

Generate ${count} flashcards. Return ONLY valid JSON:
[
  {"front": "Question or term", "back": "Answer or definition"}
]

Focus on the most important concepts, definitions, and facts.`;

    try {
      const raw = await this.generate(prompt, 'You are an expert flashcard creator. Return only valid JSON arrays.', 0.4);
      if (!raw) return SimulatedAI.generateFlashcards(material, topic, count);
      
      const jsonMatch = raw.match(/\[[\s\S]*\]/);
      if (jsonMatch) return JSON.parse(jsonMatch[0]);
      return SimulatedAI.generateFlashcards(material, topic, count);
    } catch (err) {
      console.warn('Error in generateFlashcards. Using local flashcards simulation.', err);
      return SimulatedAI.generateFlashcards(material, topic, count);
    }
  }
};

/* ======================================================
   SIMULATED AI ENGINE
   Provides extremely realistic fallback responses locally
====================================================== */

const SimulatedAI = {
  // Streams text dynamically to simulate real LLM generation
  async streamText(text, targetEl) {
    targetEl.innerHTML = '<span class="typing-cursor"></span>';
    const words = text.split(/\s+/);
    let currentText = '';
    let index = 0;
    
    return new Promise((resolve) => {
      const interval = setInterval(() => {
        if (index >= words.length) {
          clearInterval(interval);
          targetEl.innerHTML = `<div class="ai-content">${renderMarkdown(text)}</div>`;
          resolve(text);
          return;
        }
        currentText += (index === 0 ? '' : ' ') + words[index];
        targetEl.innerHTML = `<div class="ai-content">${renderMarkdown(currentText)}</div><span class="stream-cursor"></span>`;
        targetEl.scrollTop = targetEl.scrollHeight;
        index++;
      }, 25);
    });
  },

  // Routes explain vs goal breakdowns
  async handleExplainStreamOrGoal(prompt, targetEl) {
    if (prompt.includes('Break down this student goal')) {
      return this.handleGoalBreakdown(prompt, targetEl);
    }
    return this.handleExplainStream(prompt, targetEl);
  },

  // Generates smart simulated explanations based on concept
  async handleExplainStream(prompt, targetEl) {
    let concept = "this concept";
    let style = "beginner";
    
    // Parse style
    if (prompt.includes('comprehensive explanation') || prompt.includes('mechanical')) style = 'detailed';
    else if (prompt.includes('tailored to someone who loves')) style = 'personalized';
    else if (prompt.includes('real-world applications')) style = 'realworld';
    else if (prompt.includes('memory tricks')) style = 'memory';
    else if (prompt.includes('common mistakes')) style = 'mistakes';
    else if (prompt.includes('revision notes')) style = 'exam';

    // Extract concept
    const conceptMatch = prompt.match(/Explain\s+["']([^"']+)["']/i) || prompt.match(/about:\s+["']([^"']+)["']/i) || prompt.match(/about\s+"([^"]+)"/i);
    if (conceptMatch && conceptMatch[1]) {
      concept = conceptMatch[1];
    } else {
      const quotesMatch = prompt.match(/"([^"]+)"/);
      if (quotesMatch) concept = quotesMatch[1];
    }

    const name = LuminaState.user?.name || 'student';
    const interests = LuminaState.user?.interests || [];
    const interest = interests[0] || 'everyday life';

    let text = '';
    if (style === 'beginner') {
      text = `### ${concept} — The Simple Picture
      
Think of **${concept}** like a set of simple gears. Let's break it down:
- **The Core Idea:** You have an **Input** (energy or resources) and a **System** that processes it under some **Constraints** to create an **Output**.
- **Everyday Analogy:** Imagine you're baking a cake. The ingredients you put in (flour, sugar) are inputs. The oven heat and mixing are constraints. The output is a perfect cake.
- **Why it matters:** In exams, questions will ask what happens if one ingredient changes. If you double the sugar, the balance breaks down.

Always remember: complex things are just simple parts working in balance!`;
    } else if (style === 'detailed') {
      text = `### Detailed Study Note: ${concept}

This is a comprehensive study breakdown for **${concept}**, designed to cover key syllabus terms:

#### 1. Technical Overview
**${concept}** is a systematic framework in which multiple components interact. Changing one variable triggers compensatory changes across other connected parts.

#### 2. Mechanical Breakdown
- **Disturbance:** An external variable introduces stress.
- **Feedback Loop:** The system reads the change (negative feedback dampens the shift; positive feedback accelerates it).
- **Steady State:** The system settles into a revised equilibrium.

#### 3. Core Equations & Principles
Typically governed by:
$$\\text{Rate of Change} \\propto \\frac{\\text{Driving Force}}{\\text{Friction / Resistance}}$$

#### 4. Critical Concepts
- **Equilibrium:** The point of optimal balance.
- **Constraints:** The hard boundaries that limit system behavior.`;
    } else if (style === 'personalized') {
      text = `### Tailored Metaphor: ${concept} (for ${name})

Since you are a big fan of **${interests.slice(0, 3).join(', ') || 'games and stories'}**, let's understand **${concept}** by comparing it directly to **${interest}**!

Imagine **${concept}** is like a **${interest} game plan**:
- **The Core Engine:** This is your primary tactic (e.g., passing strategy, defensive line, or engine tune). It drives the momentum.
- **The Constraints:** These are the referee's whistle, the borders of the field, or budget rules. They dictate what you *can't* do.
- **The Equilibrium:** The sweet spot where your team plays in perfect harmony. Every player knows where the other is.

Just like in **${interest}**, if you try to boost one aspect (like playing all-out attack) without compensating in defense, the system fails. **${concept}** is all about keeping that tactical balance so the team functions optimally!`;
    } else if (style === 'realworld') {
      text = `### Real-World Applications of ${concept}

Why do we spend time studying **${concept}**? Here is where it manifests in practical scenarios:

1. **System & Software Engineering:** Developers rely on this balance to handle server loads and prevent database bottlenecks.
2. **Environmental Ecosystems:** Nature uses this to balance predator and prey populations. If wolves disappear, deer overpopulate and consume all vegetation, triggering resource collapse.
3. **Personal Habits & Time Management:** Balancing study blocks with recovery time is a real-world application of this exact thermodynamic concept!`;
    } else if (style === 'memory') {
      text = `### Memory Tricks & Mnemonics for ${concept}

Let's make **${concept}** stick with these easy recall hooks:

- **Mnemonic Acronym: P.A.C.E.**
  - **P** - Principle (The core rule)
  - **A** - Analogy (Your sports/story metaphor)
  - **C** - Changes (What happens when values shift)
  - **E** - Equilibrium (The stable state)

- **The Memory Palace:** Picture walking into your room. On your desk is a balance scale representing ${concept}. Inputs on the left, outputs on the right. Tap the left side and watch the right side rise to balance it out. Visualizing this makes exam recall instant.`;
    } else if (style === 'mistakes') {
      text = `### Common Mistakes & Exam Pitfalls

Avoid these classic traps when answering questions on **${concept}**:

1. **Confusing Cause and Effect:** Many students assume variable A directly increases B, when in reality a hidden third variable is driving both.
2. **Assuming Infinite Scale:** Thinking systems can scale forever. In reality, every physical system hits a bottleneck or boundary limit.
3. **Ignoring Context:** Forgetting the specific laws or assumptions (e.g. temperature, market pressure) under which this principle operates.`;
    } else if (style === 'exam') {
      text = `### Quick Revision Sheet: ${concept}

- **Definition:** The dynamic process where variables interact to balance inputs and outputs.
- **Key Equations:**
  $$\\text{Flow} = \\frac{\\text{Gradient}}{\\text{Resistance}}$$
- **Syllabus Must-Knows:**
  1. Feedback loops adjust variables dynamically.
  2. Diminishing returns occur past boundary points.
  3. External forces cause equilibrium displacement.
- **Typical Exam Prompt:** *"Calculate the new equilibrium value when resistance increases by 15% under constant load."*`;
    }

    return this.streamText(text, targetEl);
  },

  // Generates goal breakdowns locally
  async handleGoalBreakdown(prompt, targetEl) {
    let goalTitle = "Study Goal";
    const goalMatch = prompt.match(/Goal:\s+["']([^"']+)["']/i);
    if (goalMatch) goalTitle = goalMatch[1];

    const text = `### Action Plan: ${goalTitle}

I've broken this goal down into 5 bite-sized, actionable tasks. Try to complete one per study session:

1. **Step 1: Scope & Keywords (30 mins)**
   - List the key vocabulary, formulas, and headings. Put them in your notes library.
2. **Step 2: Core Explanations (45 mins)**
   - Read the basic definitions and review the personalized analogy tab to make it click.
3. **Step 3: Practice Simple Problems (45 mins)**
   - Go through 3 basic example problems step-by-step. Do not rush.
4. **Step 4: Active Recall Check (30 mins)**
   - Generate a 5-question Lumina quiz on this topic to evaluate your memory.
5. **Step 5: Review Weak Spots (30 mins)**
   - Spend a quick session reviewing the cards or concepts you got wrong in the quiz.

You've got a plan. Take a breath and let's conquer Step 1!`;

    return this.streamText(text, targetEl);
  },

  // Fallback for generate()
  generate(prompt, systemPrompt) {
    if (prompt.includes('flashcard') || (prompt.includes('front') && prompt.includes('back'))) {
      return JSON.stringify([
        {"front": "What is the core definition?", "back": "The fundamental relationship between variables keeping the system in balance."},
        {"front": "Give a real-world example of this concept.", "back": "Eco-balance (predator-prey) or supply/demand price matching."},
        {"front": "How do you calculate efficiency?", "back": "Efficiency = (Output / Input) * 100%"},
        {"front": "What is Le Chatelier's Principle?", "back": "A system at equilibrium shifts to counteract any external constraint applied to it."},
        {"front": "What is active recall?", "back": "Retrieving information from memory to strengthen neural pathways."}
      ]);
    }
    return "Simulated AI response.";
  },

  // Fallback for chat
  async streamChat(messages, targetEl) {
    const lastMsg = messages[messages.length - 1]?.content?.toLowerCase() || '';
    const name = LuminaState.user?.name || 'friend';
    const goal = LuminaState.user?.goal || 'studying';
    const interest = LuminaState.user?.interests?.[0] || 'your favorite things';
    
    let text = '';
    if (lastMsg.includes('hello') || lastMsg.includes('hi ') || lastMsg.includes('hey')) {
      text = `Hi ${name}! I'm Lumina, your personal AI study coach. 

I'm here to help you make studying less boring and way more efficient. We can explain complex concepts, build study schedules, or set up a panic study plan.

What are we learning today?`;
    } else if (lastMsg.includes('schedule') || lastMsg.includes('plan') || lastMsg.includes('organise') || lastMsg.includes('time')) {
      text = `Let's make a study schedule together! I recommend a high-yield Pomodoro session:
1. **Focus Session (25m):** Study one key concept.
2. **Mental Break (5m):** Walk around, stretch, get water.
3. **Active Recall (15m):** Test yourself on what you just studied.

What subject are we planning for?`;
    } else if (lastMsg.includes('stressed') || lastMsg.includes('tired') || lastMsg.includes('overwhelmed') || lastMsg.includes('burnout')) {
      text = `I hear you, ${name}. Take a moment to step away from your notes.

Study burnout is real, and pushing through when you are exhausted is highly counter-productive. Try this right now:
- Sit back and drop your shoulders.
- Take a deep breath: count to 4 breathing in, hold for 4, and let it go.
- Go grab a cup of water or tea.

I will be right here whenever you are ready to come back. No rush at all!`;
    } else {
      text = `That is an interesting question! Let's think about it step-by-step.

If we look at this topic in relation to your goal of **${goal}**, we can connect the principles to things you already know, like **${interest}**. 

Would you like me to:
- Explain this concept in simple terms?
- Break this down into small study tasks?
- Generate a fast quiz to check your understanding?`;
    }

    return this.streamText(text, targetEl);
  },

  // Fallback for generateQuiz
  generateQuiz(topic, difficulty, count, material) {
    return [
      {
        "question": `What is the most effective way to review "${topic}"?`,
        "options": ["Rereading notes multiple times", "Doing active recall and practice quizzes", "Studying for 10 hours straight", "High-lighting the entire page"],
        "correct": 1,
        "explanation": "Active retrieval practices like quizzes force your brain to recall information, building much stronger memory paths than passive reading."
      },
      {
        "question": `How do you handle a complex concept in "${topic}"?`,
        "options": ["Skip it and focus on easy topics", "Break it down into simpler parts", "Try to memorize it word-for-word", "Ask someone to solve it for you"],
        "correct": 1,
        "explanation": "Breaking complex systems into basic variables and rules makes them easier to digest and explain."
      },
      {
        "question": `What is the main advantage of connecting "${topic}" to your hobbies (like sports/games)?`,
        "options": ["It makes you study longer", "It connects abstract details to existing knowledge in your brain", "It makes exams easier to write", "It replaces the textbook definition"],
        "correct": 1,
        "explanation": "Analogies map new information onto strong existing frameworks, making complex concepts click instantly."
      },
      {
        "question": `What should you do if you hit a rate limit or mental block while studying "${topic}"?`,
        "options": ["Force yourself to keep going", "Take a short break and relax", "Switch to another subject immediately", "Give up on the goal"],
        "correct": 1,
        "explanation": "Taking a structured 5-minute break allows the brain to enter diffuse mode, which helps resolve blocks."
      },
      {
        "question": `What is the primary factor that drives memory retention for "${topic}"?`,
        "options": ["Repetition and active retrieval", "The size of your study textbook", "How long you stayed awake studying", "The color of your highlighter"],
        "correct": 0,
        "explanation": "Spaced repetition combined with active retrieval is clinically proven to be the most effective study methodology."
      }
    ].slice(0, count);
  },

  // Fallback for generatePanicPlan
  generatePanicPlan(subject, topics, hours, confidence, material) {
    const topicList = topics.split(',').map(t => t.trim());
    return {
      "mustKnow": [
        {"topic": `Core Terminology of ${subject}`, "reason": "Saves 25% of exam points", "estimatedMinutes": 30},
        {"topic": `${topicList[0] || 'Core Subject'} Fundamentals`, "reason": "Tested in almost all past papers", "estimatedMinutes": 45}
      ],
      "important": [
        {"topic": "Practice problems and sample questions", "reason": "Crucial for applying formulas", "estimatedMinutes": 35},
        {"topic": `${topicList[1] || 'Syllabus Topic'} Key Points`, "reason": "High probability of essay prompt", "estimatedMinutes": 25}
      ],
      "ifTimeAllows": [
        {"topic": "Detailed proofs and edge cases", "reason": "Bonus points for top grades", "estimatedMinutes": 15}
      ],
      "schedule": [
        {"time": "0m - 15m", "activity": "Review core definitions and flashcards", "duration": "15 min", "type": "study"},
        {"time": "15m - 45m", "activity": "Solve 3 past paper questions", "duration": "30 min", "type": "study"},
        {"time": "45m - 55m", "activity": "Take a quick walking break to relax", "duration": "10 min", "type": "break"},
        {"time": "55m - 80m", "activity": "Self-quiz on the key formulas", "duration": "25 min", "type": "study"},
        {"time": "80m - 90m", "activity": "Quick final review of formulas", "duration": "10 min", "type": "study"}
      ],
      "keyTips": [
        "Focus on core definitions and practice questions instead of highlighting chapters.",
        "Sleep is critical. Do not pull an all-nighter; a tired brain loses recall speed.",
        "Secure the easy marks first during the exam to build momentum."
      ],
      "examPredictions": [
        `Expected essay prompt comparing variables of ${subject}.`,
        `Likely question on calculating change rates in ${topicList[0] || 'the core topic'}.`
      ],
      "encouragement": `Take a deep breath, ${LuminaState.user?.name || 'friend'}. With ${hours} hours left, you have plenty of time to lock in the highest-yielding marks. Focus on the must-know concepts, get some sleep, and walk in confident. You've got this!`
    };
  },

  // Fallback for generateFlashcards
  generateFlashcards(material, topic, count) {
    return [
      {"front": `Define the core mechanism of ${topic}.`, "back": "The relationship between variables where inputs adjust to fit constraints."},
      {"front": "Give a real-world example of this concept.", "back": "Supply & demand matching or thermal equilibrium in physics."},
      {"front": "How do you optimize study retention?", "back": "Using active recall quizzes combined with spaced repetition."},
      {"front": "What is Le Chatelier's rule?", "back": "If a system at equilibrium is disturbed, it shifts to counteract the disturbance."},
      {"front": "What is the common trap in exams for this?", "back": "Confusing correlation with direct causation."}
    ].slice(0, count);
  }
};
