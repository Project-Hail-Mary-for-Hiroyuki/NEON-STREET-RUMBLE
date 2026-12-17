export interface InputSnapshot {
  moveX: number;
  moveZ: number;
  attack: boolean;
  jump: boolean;
  uppercut: boolean;
  dash: boolean;
  parry: boolean;
  overdrive: boolean;
  pause: boolean;
  restart: boolean;
  mute: boolean;
}

export class InputManager {
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private stickX = 0;
  private stickZ = 0;

  constructor() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.reset);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const block = [
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'Space',
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
    ];
    if (block.includes(e.code)) e.preventDefault();
    if (!this.keys.has(e.code)) {
      this.pressed.add(e.code);
    }
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  public triggerAction(
    action: 'attack' | 'jump' | 'uppercut' | 'dash' | 'parry' | 'overdrive' | 'pause'
  ) {
    const map: Record<typeof action, string> = {
      attack: 'KeyJ',
      jump: 'KeyK',
      uppercut: 'KeyL',
      dash: 'KeyI',
      parry: 'Space',
      overdrive: 'KeyO',
      pause: 'KeyP',
    };
    this.pressed.add(map[action]);
  }

  public setVirtualStick(x: number, z: number) {
    this.stickX = Math.max(-1, Math.min(1, x));
    this.stickZ = Math.max(-1, Math.min(1, z));
  }

  public reset = () => {
    this.keys.clear();
    this.pressed.clear();
    this.stickX = 0;
    this.stickZ = 0;
  };

  public sample(): InputSnapshot {
    let moveX = this.stickX;
    let moveZ = this.stickZ;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveX -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveX += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveZ -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveZ += 1;

    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    const snap: InputSnapshot = {
      moveX,
      moveZ,
      attack: this.pressed.has('KeyJ') || this.pressed.has('KeyZ'),
      jump: this.pressed.has('KeyK') || this.pressed.has('KeyX'),
      uppercut: this.pressed.has('KeyL') || this.pressed.has('KeyC'),
      dash: this.pressed.has('KeyI') || this.pressed.has('KeyV'),
      parry:
        this.pressed.has('Space') ||
        this.pressed.has('ShiftLeft') ||
        this.pressed.has('ShiftRight') ||
        this.pressed.has('KeyU'),
      overdrive: this.pressed.has('KeyO') || this.pressed.has('KeyE'),
      pause: this.pressed.has('KeyP') || this.pressed.has('Escape'),
      restart: this.pressed.has('KeyR'),
      mute: this.pressed.has('KeyM'),
    };
    this.pressed.clear();
    return snap;
  }

  public bindVirtualControls(root: HTMLElement) {
    // Multi-touch virtual analog stick
    const zone = root.querySelector<HTMLElement>('#stick-zone');
    const knob = root.querySelector<HTMLElement>('#stick-knob');
    if (zone && knob) {
      let stickPid: number | null = null;
      const update = (clientX: number, clientY: number) => {
        const rect = zone.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const maxR = rect.width * 0.36;
        let dx = clientX - cx;
        let dy = clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        knob.style.transform = `translate(${dx}px, ${dy}px)`;
        const dead = 0.16;
        const nx = dx / maxR;
        const ny = dy / maxR;
        this.setVirtualStick(Math.abs(nx) < dead ? 0 : nx, Math.abs(ny) < dead ? 0 : ny);
      };
      const release = (pid: number) => {
        if (stickPid !== pid) return;
        stickPid = null;
        knob.style.transform = 'translate(0px, 0px)';
        this.setVirtualStick(0, 0);
      };
      zone.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (stickPid !== null) return;
        stickPid = e.pointerId;
        zone.setPointerCapture(e.pointerId);
        update(e.clientX, e.clientY);
      });
      zone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== stickPid) return;
        e.preventDefault();
        update(e.clientX, e.clientY);
      });
      zone.addEventListener('pointerup', (e) => release(e.pointerId));
      zone.addEventListener('pointercancel', (e) => release(e.pointerId));
    }

    const buttons = root.querySelectorAll<HTMLElement>('[data-action]');
    buttons.forEach((btn) => {
      const action = btn.dataset.action as
        | 'attack'
        | 'jump'
        | 'uppercut'
        | 'dash'
        | 'parry'
        | 'overdrive';
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.classList.add('pressed');
        this.triggerAction(action);
      });
      const clear = () => btn.classList.remove('pressed');
      btn.addEventListener('pointerup', clear);
      btn.addEventListener('pointercancel', clear);
      btn.addEventListener('pointerleave', clear);
    });
  }
}
