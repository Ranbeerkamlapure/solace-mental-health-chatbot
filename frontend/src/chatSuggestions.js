const followUps = [
  [/\b(stress(?:ed|ful)?|anxious|overwhelm(?:ed)?|exams?|deadline|panic)\b/i, [
    "Can we break this down into one small step?",
    "I’d like to talk about what feels overwhelming.",
  ]],
  [/\b(lonel(?:y|iness)|isolated|alone|friendship)\b/i, [
    "Can we talk about why I feel disconnected?",
    "What’s a low-pressure way to reach out to someone?",
  ]],
  [/\b(sleep|tired|insomnia|exhausted)\b/i, [
    "Can we talk through what’s keeping me up?",
    "Help me think of one way to wind down.",
  ]],
  [/\b(motivat(?:ion|ed)|stuck|procrastinat\w*)\b/i, [
    "Help me choose one manageable thing to start with.",
    "Can we talk about what’s making it hard to get started?",
  ]],
];

export function suggestedReplies(userText) {
  return followUps.find(([pattern]) => pattern.test(userText))?.[1] ?? [
    "Can you help me put this feeling into words?",
    "What’s one small step I could take right now?",
  ];
}
