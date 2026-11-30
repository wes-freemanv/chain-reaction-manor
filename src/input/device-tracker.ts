// Which device the player last used (milestone 03), so prompts show matching glyphs. Only
// meaningful input switches it: stick noise inside the deadzone never does.
export type InputDevice = 'kbm' | 'pad';

export function createDeviceTracker(initial: InputDevice = 'kbm') {
  let device = initial;
  return {
    get device() {
      return device;
    },
    /** Records input from `kind`. Returns true when the active device changed. */
    note(kind: InputDevice, meaningful: boolean): boolean {
      if (!meaningful || kind === device) return false;
      device = kind;
      return true;
    },
  };
}
