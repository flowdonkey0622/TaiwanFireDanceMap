export async function loadRows<T>(query: {
  range(from: number, to: number): PromiseLike<{
    data: T[] | null;
    error: unknown;
    count: number | null;
  }>;
}) {
  const rows: T[] = [];
  while (true) {
    const { data, error, count } = await query.range(rows.length, rows.length + 499);
    if (error) throw error;
    if (!data?.length) {
      if (count !== null && rows.length < count) throw new Error("資料載入不完整。");
      return rows;
    }
    rows.push(...data);
    if (count !== null && rows.length >= count) return rows;
  }
}
