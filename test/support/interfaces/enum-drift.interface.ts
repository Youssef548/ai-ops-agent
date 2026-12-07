export interface EnumColumnCase {
  table: string;
  column: string;
  values: readonly string[];
}

export interface ConstraintDefRow {
  def: string;
}

export interface IndexDefRow {
  indexdef: string;
}
