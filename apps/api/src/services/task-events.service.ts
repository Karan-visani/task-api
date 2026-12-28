import { Response } from 'express';

const userConnections = new Map<number, Set<Response>>();

export function addTaskConnection(userId: number, res: Response) {
  let connections = userConnections.get(userId);

  if (!connections) {
    connections = new Set<Response>();
    userConnections.set(userId, connections);
  }

  connections.add(res);

  res.on('close', () => {
    connections?.delete(res);

    if (connections?.size === 0) {
      userConnections.delete(userId);
    }
  });
}

export function publishTaskEvent(userId: number, event: string, data: unknown) {
  const connections = userConnections.get(userId);

  if (!connections) return;

  const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;

  for (const connection of connections) {
    connection.write(message);
  }
}
