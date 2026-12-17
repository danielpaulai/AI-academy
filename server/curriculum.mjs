export const resources = [
  {
    id: 'task-brief',
    title: 'From task to AI brief',
    kind: 'Video lesson',
    duration: '1 min',
    art: 0,
    summary: 'Turn a vague request into a brief an assistant can act on.',
    body: [
      [
        'Start with one job',
        'Pick a task with a clear finish line, like writing the follow-up after a client call. Give the assistant the notes it needs to do that one job.',
      ],
      [
        'Name the output',
        'Ask for a short email that lists decisions, owners and next steps. Say who will read it and what they should be able to do afterwards.',
      ],
      [
        'Set a check',
        'Tell the assistant to flag missing owners or dates. Compare its draft with your notes before you send it.',
      ],
    ],
    video: '/api/media/task-brief.mp4',
  },
  {
    id: 'workflow-audit',
    title: 'Find your first workflow',
    kind: 'Field guide',
    duration: '5 min',
    art: 1,
    summary: 'Find a repeatable task worth handing to AI this week.',
    body: [
      [
        'List three repeats',
        'Look at yesterday’s calendar and sent messages. Write down three things you made, such as a weekly update, call summary or customer reply.',
      ],
      [
        'Pick a small experiment',
        'Choose the task with the clearest inputs and easiest review. Record how long it took last time, including the time spent checking your work.',
      ],
      [
        'Run it once',
        'Try the task on a familiar example. Time the draft and review separately, then record what you would change before you try it again.',
      ],
    ],
  },
  {
    id: 'prompt-workbench',
    title: 'The reusable prompt builder',
    kind: 'Template',
    duration: '4 min',
    art: 2,
    summary:
      'Write a reusable brief for a task you do often. Save your version and copy it into your AI tool.',
    body: [
      [
        'Make it repeatable',
        'Replace the bracketed fields with your own instructions. Keep the final input as a placeholder so you can reuse the brief.',
      ],
    ],
    template:
      'Task: Help me [specific task].\nAudience: [who will use the result].\nInput: [paste the source material here].\nOutput: Return [format, length and tone].\nReview: Flag missing information and list anything I should verify.',
  },
]
export const challenge = {
  title: 'Build your first AI workflow',
  description:
    'Take one task off your weekly list. Find it, brief it, and turn it into a workflow you can reuse.',
  steps: ['workflow-audit', 'task-brief', 'prompt-workbench'],
}
