export interface PolicySection {
  readonly id: string;
  readonly title: string;
  readonly content: readonly string[];
}

export interface PolicyCategory {
  readonly category: string;
  readonly sections: readonly PolicySection[];
}
