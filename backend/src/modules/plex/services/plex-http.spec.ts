import * as http from 'http';
import type { AddressInfo } from 'net';
import { dispatchPlexRequest } from '@/modules/plex/services/plex-http';

describe('dispatchPlexRequest', () => {
  it('fails when Plex drops the connection halfway through a reply', async () => {
    const server = http.createServer((_request, response) => {
      response.writeHead(200, { 'content-length': '1000' });
      response.write('{"Media', () => response.destroy());
    });
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    const { port } = server.address() as AddressInfo;

    try {
      await expect(
        dispatchPlexRequest({
          send: http.request,
          options: { hostname: '127.0.0.1', port, path: '/' },
          timeoutMs: 1000,
          timeoutMessage: 'Request timeout',
        }),
      ).rejects.toMatchObject({ code: 'ECONNRESET' });
    } finally {
      server.close();
    }
  });
});
