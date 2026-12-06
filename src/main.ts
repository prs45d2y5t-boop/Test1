import './ui/style.css';
import { attachKeyboard } from './input/input';
import { createGame } from './game';
import { handleCommand, mountUi } from './ui/ui';

const game = createGame();
mountUi(game);
attachKeyboard(handleCommand);
