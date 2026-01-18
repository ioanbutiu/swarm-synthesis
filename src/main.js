
import './style.css'
import { World } from './World.js'

const app = document.querySelector('#app')
const world = new World(app)

const overlay = document.querySelector('#overlay');
const startBtn = document.querySelector('#start-btn');

startBtn.addEventListener('click', async () => {
  overlay.style.display = 'none';
  await world.start();
});

function animate() {
  requestAnimationFrame(animate)
  world.render()
}

animate()
