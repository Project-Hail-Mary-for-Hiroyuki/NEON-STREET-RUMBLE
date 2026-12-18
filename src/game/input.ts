export interface InputSnapshot {
  moveX: number;
  moveZ: number;
  attackPressed: boolean;
  attackHeld: boolean;
  guardPressed: boolean;
  guardHeld: boolean;
  jump: boolean;
  pause: boolean;
  restart: boolean;
  mute: boolean;
}

export class InputManager {
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private stickX = 0;
  private stickZ = 0;

  private mouseRightHeld = false;
  private mouseRightPressed = false;
  private mouseLeftHeld = false;
  private mouseLeftPressed = false;
  private touchAttackHeld = false;
  private touchGuardHeld = false;

  constructor() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.reset);
  }

  public bindMouseTarget(target: HTMLElement) {
    target.addEventListener('contextmenu', (e) => {
      e.preventDefault();
    });

    target.addEventListener('mousedown', (e) => {
      // Never hijack clicks on UI buttons, sliders, or overlays
      const el = e.target as HTMLElement | null;
      if (el && (el.closest('button') || el.closest('input') || el.closest('.modal-card') || el.closest('.title-card'))) {
        return;
      }
      if (e.button === 0) {
        e.preventDefault();
        if (!this.mouseLeftHeld) this.mouseLeftPressed = true;
        this.mouseLeftHeld = true;
      } else if (e.button === 2) {
        e.preventDefault();
        if (!this.mouseRightHeld) this.mouseRightPressed = true;
        this.mouseRightHeld = true;
      }
    });

    window.addEventListener('mouseup', (e) => {
      if (e.button === 2) this.mouseRightHeld = false;
      if (e.button === 0) this.mouseLeftHeld = false;
    });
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

  public triggerAction(action: 'attack' | 'guard' | 'jump' | 'pause') {
    if (action === 'attack') {
      this.mouseLeftPressed = true;
    } else if (action === 'guard') {
      this.mouseRightPressed = true;
    } else if (action === 'jump') {
      this.pressed.add('Space');
    } else if (action === 'pause') {
      this.pressed.add('KeyP');
    }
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
    this.mouseRightHeld = false;
    this.mouseRightPressed = false;
    this.mouseLeftHeld = false;
    this.mouseLeftPressed = false;
    this.touchAttackHeld = false;
    this.touchGuardHeld = false;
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

    const keyAtkHeld = this.keys.has('KeyJ') || this.keys.has('KeyZ');
    const keyAtkPressed = this.pressed.has('KeyJ') || this.pressed.has('KeyZ');
    const keyGuardHeld =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.keys.has('KeyF') ||
      this.keys.has('KeyH');
    const keyGuardPressed =
      this.pressed.has('ShiftLeft') ||
      this.pressed.has('ShiftRight') ||
      this.pressed.has('KeyF') ||
      this.pressed.has('KeyH');

    const snap: InputSnapshot = {
      moveX,
      moveZ,
      attackPressed: this.mouseLeftPressed || keyAtkPressed,
      attackHeld: this.mouseLeftHeld || this.touchAttackHeld || keyAtkHeld,
      guardPressed: this.mouseRightPressed || keyGuardPressed,
      guardHeld: this.mouseRightHeld || this.touchGuardHeld || keyGuardHeld,
      jump: this.pressed.has('Space') || this.pressed.has('KeyK') || this.pressed.has('KeyX'),
      pause: this.pressed.has('KeyP') || this.pressed.has('Escape'),
      restart: this.pressed.has('KeyR'),
      mute: this.pressed.has('KeyM'),
    };

    this.pressed.clear();
    this.mouseRightPressed = false;
    this.mouseLeftPressed = false;
    return snap;
  }

  public bindVirtualControls(root: HTMLElement) {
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
      const action = btn.dataset.action as 'attack' | 'guard' | 'jump';
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.classList.add('pressed');
        if (action === 'attack') this.touchAttackHeld = true;
        if (action === 'guard') this.touchGuardHeld = true;
        this.triggerAction(action);
      });
      const clear = () => {
        btn.classList.remove('pressed');
        if (action === 'attack') this.touchAttackHeld = false;
        if (action === 'guard') this.touchGuardHeld = false;
      };
      btn.addEventListener('pointerup', clear);
      btn.addEventListener('pointercancel', clear);
      btn.addEventListener('pointerleave', clear);
    });
  }
}
