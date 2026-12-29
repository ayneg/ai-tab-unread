/** An optional Chrome permission used as an on/off switch, so that no separate setting can disagree with it. */
export interface PermissionSwitch {
  isOn(): Promise<boolean>;
  /** Asks the user. Must be called directly from a click. */
  turnOn(): Promise<unknown>;
  turnOff(): Promise<unknown>;
  onChange(listener: () => void): void;
}
