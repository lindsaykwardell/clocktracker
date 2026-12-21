interface Window {
  archiveFolder?: { save(game: object): Promise<void>; unmount(): void };
}
