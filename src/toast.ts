import { backend } from './backend';
import { createToastController } from './controller';

export const toast = createToastController(backend);
