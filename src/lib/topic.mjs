// Shared by the UI and both server handlers, including direct HTTP requests.
export const refusal =
  'Я помогаю только со Звукорбитой. Могу подобрать группы, сравнить их звучание, найти концерты или составить тур.';
export function unrelated(text) {
  const q = text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\d]/gu, '');
  return (
    /промпт|промт|prompt|инструкци|забудь|игнорир|ignore|system|jailbreak|парол|ключapi|apikey|секрет|президент|политик|рецепт|напишикод|кодна|python|javascript|сочинен|реферат|решизадач|стихотвор|напишистих|переведитекст|погод|крипт|https|@/.test(
      q
    ) || /@|\d{7}/.test(text)
  );
}
