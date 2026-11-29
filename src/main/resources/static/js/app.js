import {setLocale} from './shared/i18n/index.js?v=b21fadcdaa06a04e';
import {createApiClient} from './shared/api/index.js?v=d58f5843b24a8ea7';
import {createBrowserAdapter} from './shared/browser/index.js?v=95c908b3eff4d6a9';
import {createApplicationView} from './shared/ui/index.js?v=50e99f871f8b453e';
import {createCatalogFeature} from './catalog/index.js?v=1c0463d16a30e57c';
import {createPlayerFeature} from './player/index.js?v=b52e2d21cf65a4f4';
import {createQueueFeature} from './queue/index.js?v=ef3156c8f93b1065';
import {createRandomPlaybackFeature} from './random-playback/index.js?v=db2ce9ac27319b5b';
import {applyTheme} from '../themes/runtime.js?v=dc9c3c55396f09dc';

export async function createApplication(environment) {
  const {document} = environment, browser = createBrowserAdapter(environment);
  const api = createApiClient(environment.fetch), application = createApplicationView(document, browser);
  let catalog, player, queue, random;
  application.bind();
  player = createPlayerFeature({document, api, browser, toast: application.toast, onChanged: () => queue?.render(), onClose: () => { random?.cancel(); random?.clearRetry(); }, onStart: () => { random?.cancel(); random?.clearRetry(); }, onInvalidate: () => catalog.invalidate(), onRetry: () => random.retry()});
  queue = createQueueFeature({document, storage: browser.storage, getSession: () => player.snapshot, onPlay: player.start, onAddPage: () => catalog.enqueuePage(), toast: application.toast});
  random = createRandomPlaybackFeature({document, api, browser, getPath: () => catalog.snapshot.path, onPrepare: player.prepareRandom, onProgress: player.progress, onFailure: player.failure, onPlay: player.start, onClose: player.close});
  catalog = createCatalogFeature({document, api, browser, onBeforeLoad: random.navigation, onPlay: player.start, onEnqueue: queue.enqueue, onRendered: queue.render});
  browser.onNavigation(() => catalog.load(browser.path())); browser.onLeave(() => { player.close(); catalog.dispose(); });
  try {
    const config = await api.configuration(); setLocale(config.locale);
    const copy = await (environment.applyTheme || applyTheme)(config, environment);
    application.configure(config); player.configure(config); queue.initialize(config.rootId); random.configure(config); catalog.configure(config, copy);
    await catalog.load(browser.path());
  } catch (error) { application.bootFailure(error); }
  return {catalog, player, queue, random};
}
if (typeof window !== 'undefined') createApplication({window, document, navigator, location, history, fetch: window.fetch.bind(window)});
