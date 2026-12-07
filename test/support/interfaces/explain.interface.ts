export interface PlanNode {
  'Node Type': string;
  'Index Name'?: string;
  Plans?: PlanNode[];
}

export interface ExplainRow {
  'QUERY PLAN': { Plan: PlanNode }[];
}
