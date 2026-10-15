import { Application, reactive } from '@motifx/core';
import { Greeting } from '{{name}}';

const user = reactive({ name: 'Ada', log: [] as { id: number; text: string }[] });
let nextId = 1;

function Demo() {
  return (
    <main>
      <h1>Greeting</h1>
      <label>
        Name <input x-model={() => user.name} />
      </label>
      <Greeting name={() => user.name} onGreet={(n) => user.log.unshift({ id: nextId++, text: `Greeted ${n}` })} />
      <ul>
        {user.log.map((entry) => (
          <li key={entry.id}>{entry.text}</li>
        ))}
      </ul>
    </main>
  );
}

Application.CreateBuilder().build().run('#app', <Demo />);
