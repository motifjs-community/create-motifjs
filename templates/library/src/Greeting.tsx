import { Bind, Component, IBaseProp, reactive, read } from '@motifx/core';

/** Props of {@link Greeting}. */
export interface GreetingProps {
  /**
   * Who to greet. Pass a string, or a getter (`() => user.name`) to keep the text live.
   * @example <Greeting name={() => user.name} />
   */
  name: Bind<string>;
  /**
   * Called with the current name each time the button is pressed.
   * Named `onGreet`, not `onClick`: a DOM event name on a component tag becomes a listener and never reaches props.
   * @example <Greeting name="Ada" onGreet={(n) => console.log(n)} />
   */
  onGreet?: (name: string) => void;
}

/**
 * Greets someone and counts how often the button was pressed.
 * Replace it with your package's first component; it shows the prop contract (`Bind<T>` + `read()`).
 *
 * @example
 * ```tsx
 * const user = reactive({ name: 'Ada' });
 * <Greeting name={() => user.name} onGreet={(n) => console.log('greeted', n)} />
 * ```
 */
export class Greeting extends Component<HTMLDivElement, GreetingProps> {
  private state = reactive({ count: 0 });

  constructor(props: IBaseProp<GreetingProps>) {
    super(props);
  }

  // The root <div> comes from the generic; view() returns its content, not another <div>.
  override onConfigured() {
    this.class.add('mx-greeting');
  }

  /** How many times the button was pressed. Public so a parent holding a `ref` can read it. */
  get count() {
    return this.state.count;
  }

  override view() {
    return (
      <>
        <span class="mx-greeting__text">Hello, {() => read(this.props.name)}!</span>
        <button type="button" class="mx-greeting__button" onclick={() => this.greet()}>
          Greeted {this.state.count} times
        </button>
      </>
    );
  }

  private greet() {
    this.state.count++;
    this.props.onGreet?.(read(this.props.name));
  }
}
