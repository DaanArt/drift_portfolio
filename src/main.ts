import './shared/base.css'
import { startApp } from './app.ts'
import { loadSequence } from './content.ts'
import { WORLDS } from './worlds/registry.ts'

const params = new URLSearchParams(location.search)
startApp(document.getElementById('app')!, loadSequence(), WORLDS, {
  test: params.has('test'),
  floor: params.get('debug') === 'floor',
})
