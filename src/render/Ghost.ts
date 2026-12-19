// Catastrophe placement ghost: a soft ring on the ground (green-ish = OK, red with ✖ = not here) plus a heading arrow.
import { BoxGeometry, CircleGeometry, ConeGeometry, Group, Mesh, MeshBasicMaterial, RingGeometry } from 'three';

export class Ghost {
  readonly group = new Group();
  private ring: Mesh;
  private disc: Mesh;
  private cross: Group;
  private arrow: Mesh;
  private ringMat = new MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.85, depthWrite: false });
  private discMat = new MeshBasicMaterial({ color: '#FFFFFF', transparent: true, opacity: 0.22, depthWrite: false });
  private t = 0;

  constructor() {
    this.ring = new Mesh(new RingGeometry(0.88, 1, 48), this.ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.disc = new Mesh(new CircleGeometry(0.88, 48), this.discMat);
    this.disc.rotation.x = -Math.PI / 2;
    const xm = new MeshBasicMaterial({ color: '#E63946' });
    this.cross = new Group();
    for (const a of [Math.PI / 4, -Math.PI / 4]) {
      const bar = new Mesh(new BoxGeometry(0.25, 0.08, 1.3), xm);
      bar.rotation.y = a;
      this.cross.add(bar);
    }
    this.arrow = new Mesh(new ConeGeometry(0.22, 0.5, 3), new MeshBasicMaterial({ color: '#FFFFFF' }));
    this.arrow.rotation.x = Math.PI / 2;
    const arrowHolder = new Group();
    arrowHolder.add(this.arrow);
    this.arrow.position.z = 1.25;
    this.group.add(this.ring, this.disc, this.cross, arrowHolder);
    this.group.renderOrder = 5;
    this.group.visible = false;
  }

  show(x: number, y: number, z: number, radius: number, ok: boolean, color: string, heading: number | null): void {
    this.group.visible = true;
    this.group.position.set(x, y + 0.12, z);
    this.group.scale.setScalar(radius);
    this.ringMat.color.set(ok ? color : '#E63946');
    this.discMat.color.set(ok ? color : '#E63946');
    this.cross.visible = !ok;
    const holder = this.arrow.parent!;
    holder.visible = ok && heading !== null;
    if (heading !== null) holder.rotation.y = heading;
  }

  hide(): void {
    this.group.visible = false;
  }

  update(dt: number): void {
    if (!this.group.visible) return;
    this.t += dt;
    this.ringMat.opacity = 0.6 + Math.sin(this.t * 6) * 0.25;
  }
}
