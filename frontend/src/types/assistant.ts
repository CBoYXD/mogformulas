export const actions = {
  explain: 'Пояснити',
  memory: 'Як запам’ятати',
  mistake: 'Розібрати помилку',
  practice: 'Дати вправу',
  check: 'Перевірити розв’язання',
  socratic: 'Лише підказки',
  plan: 'Скласти план',
};

export type Mode = keyof typeof actions;
