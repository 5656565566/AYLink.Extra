export function createVideoRecoveryScope() {
  let generation = 0;
  let active = false;

  function cancel() {
    generation++;
    active = false;
  }

  function begin(isConnectionCurrent: () => boolean) {
    if (active) return null;
    active = true;
    const current = ++generation;
    return () => active && generation === current && isConnectionCurrent();
  }

  return { begin, cancel };
}
