const angleBetween = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const minimumRotation = 150 * Math.PI / 180;

export class SpinDetector {
  constructor() {
    this.reset();
  }

  reset() {
    this.forwardTime = 0;
    this.startHeading = null;
    this.startTravel = 0;
    this.elapsed = 0;
    this.reversedTime = 0;
  }

  step({ heading, vx, vz, airHeight }, dt) {
    const speed = Math.hypot(vx, vz);
    if (speed < 1.8 || airHeight > 0) {
      this.reset();
      return false;
    }
    const travel = Math.atan2(vx, -vz);
    const alignment = Math.cos(heading - travel);
    if (speed >= 3.5 && alignment > .98) {
      this.forwardTime += dt;
      if (this.forwardTime >= .18) {
        this.startHeading = heading;
        this.startTravel = travel;
        this.elapsed = 0;
        this.reversedTime = 0;
      }
      return false;
    }

    this.forwardTime = 0;
    if (this.startHeading === null) return false;
    this.elapsed += dt;
    if (this.elapsed > 2.5) {
      this.reset();
      return false;
    }

    const spun = Math.abs(angleBetween(heading, this.startHeading)) >= minimumRotation;
    const stayedOnCourse = Math.abs(angleBetween(travel, this.startTravel)) < Math.PI / 2;
    this.reversedTime = spun && stayedOnCourse && alignment < -.7 ? this.reversedTime + dt : 0;
    if (this.reversedTime < .08) return false;
    this.reset();
    return true;
  }
}
