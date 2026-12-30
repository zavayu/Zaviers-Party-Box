export class BaseGame {
  constructor(room, publishRoom) {
    this.room = room
    this.publishRoom = publishRoom
  }

  publish() {
    this.publishRoom?.(this.room.code)
  }

  shuffleArray(array) {
    const shuffled = [...array]
    for (let index = shuffled.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1))
      ;[shuffled[index], shuffled[other]] = [shuffled[other], shuffled[index]]
    }
    return shuffled
  }
}
