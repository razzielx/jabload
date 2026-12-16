import { Loading } from 'solid-js';
import { Router } from './router';
import './App.css';

// App shell. Single-page app: the router exists because the file-routes
// convention expects src/routes, but there is exactly one route (index).
// The Loading boundary covers the router's async route-module load (without
// it, dev reports ASYNC_OUTSIDE_LOADING_BOUNDARY).
export default function App() {
  return (
    <Router>
      {(props) => (
        <Loading fallback={<main>Loading…</main>}>{props.children}</Loading>
      )}
    </Router>
  );
}
