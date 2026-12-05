export const cineIntro: (
  container: HTMLElement,
  list: { src: string; title: string }[],
  sfx: unknown,
  done: () => void,
) => () => void;
