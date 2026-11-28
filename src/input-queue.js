export const maxQueuedInputs = 36;

export function discardStaleInputs(peer) {
  if (peer.queue.length <= maxQueuedInputs) return 0;
  const removed = peer.queue.splice(0, peer.queue.length - 12);
  peer.inputAck = removed.at(-1).sequence;
  return removed.length;
}
