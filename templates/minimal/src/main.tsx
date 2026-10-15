import './styles.css';
import { Application } from '@motifx/core';
import { Counter, Greeting, MessageBox } from './App';

// One builder/app per page. app.run mounts the root component into #app.
function Root() {
  return (
    <main class="wrap">
      <h1>MotifJS</h1>
      <p class="hint">Three component styles, one reactivity model. Edit src/App.tsx.</p>
      <section class="card"><h2>Class</h2><Counter /></section>
      <section class="card"><h2>Function</h2><Greeting name="Motif" /></section>
      <section class="card"><h2>Options API</h2><MessageBox /></section>
    </main>
  );
}

Application.CreateBuilder().build().run('#app', <Root />);
