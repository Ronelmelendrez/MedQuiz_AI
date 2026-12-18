export type CursorPageParams = {
  limit: number;
  cursor?: string;
};

export type OffsetPageParams = {
  page: number;
  pageSize: number;
};

export type Page<T> = {
  items: T[];
  nextCursor: string | null;
  total?: number;
};
