/**
 * The Deep Search Radar line on Messages (report 18 Dec, Week 3 of the
 * rollout: "2 threads, 1 waiting on you"). Pure over the thread list the page
 * already loaded, so the line can never claim more than the list shows.
 *
 * A thread counts once it has a message (empty threads are hidden by default
 * on the page); it is "waiting on you" when it has something unread.
 */
export type MessagesRadarThread = { message_count?: number | null; unread: number };

export function messagesRadarCounts(threads: readonly MessagesRadarThread[]): {
  threads: number;
  waiting: number;
} {
  return {
    threads: threads.filter((t) => (t.message_count ?? 0) > 0).length,
    waiting: threads.filter((t) => t.unread > 0).length,
  };
}

export function messagesRadarText(threads: readonly MessagesRadarThread[]): string {
  const { threads: n, waiting } = messagesRadarCounts(threads);
  if (n === 0 && waiting === 0) {
    return "No messages yet. Each role and each candidate gets its own thread here.";
  }
  const count = Math.max(n, waiting);
  const head = `${count} ${count === 1 ? "thread" : "threads"}`;
  if (waiting === 0) return `${head}, nothing waiting on you`;
  return `${head}, ${waiting} waiting on you`;
}
