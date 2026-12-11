export type DropdownValue = string | number;

export interface DropdownOption {
  value: DropdownValue;
  label: string;
  disabled?: boolean;
}
