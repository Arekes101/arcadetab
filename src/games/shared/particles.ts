interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number }
interface Label { x: number; y: number; life: number; text: string; color: string }

/** Square pixel debris and floating score labels shared by the canvas games. */
export class Effects {
  private particles: Particle[] = [];
  private labels: Label[] = [];

  constructor(private readonly enabled: boolean) {}

  burst(x: number, y: number, color: string, count = 10, speed = 140): void {
    if (!this.enabled) return;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.7);
      const max = 0.3 + Math.random() * 0.35;
      this.particles.push({ x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, life: max, max, color, size: 3 + Math.floor(Math.random() * 3) });
    }
  }

  label(x: number, y: number, text: string, color: string): void {
    this.labels.push({ x, y, life: 0.7, text, color });
  }

  update(dt: number): void {
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    for (const l of this.labels) {
      l.life -= dt;
      if (this.enabled) l.y -= 30 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    this.labels = this.labels.filter((l) => l.life > 0);
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      ctx.globalAlpha = p.life / p.max;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
    }
    ctx.font = '10px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    for (const l of this.labels) {
      ctx.globalAlpha = Math.min(1, l.life * 3);
      ctx.fillStyle = l.color;
      ctx.fillText(l.text, l.x, l.y);
    }
    ctx.globalAlpha = 1;
  }
}
