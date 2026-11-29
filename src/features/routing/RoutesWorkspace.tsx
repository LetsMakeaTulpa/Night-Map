import { useState } from 'react';
import { RoutePanel } from './RoutePanel';
import { LastConnectionPanel } from './LastConnectionPanel';

/**
 * Planning a walk and planning the last scheduled bus are different jobs, so
 * they share the workspace behind an explicit switch rather than one form.
 */
export function RoutesWorkspace() {
  const [mode, setMode] = useState<'walk' | 'last'>('walk');

  return (
    <div className="routes-workspace">
      <div className="route-modes" role="group" aria-label="Route planner">
        <button
          type="button"
          className={mode === 'walk' ? 'is-active' : ''}
          aria-pressed={mode === 'walk'}
          onClick={() => setMode('walk')}
        >
          Walk
        </button>
        <button
          type="button"
          className={mode === 'last' ? 'is-active' : ''}
          aria-pressed={mode === 'last'}
          onClick={() => setMode('last')}
        >
          Last connection
        </button>
      </div>
      {mode === 'walk' ? <RoutePanel /> : <LastConnectionPanel />}
    </div>
  );
}
