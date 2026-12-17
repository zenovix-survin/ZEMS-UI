
import {
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
} from '@microsoft/signalr'

import type {
  HubConnection,
} from '@microsoft/signalr'

import {
  API_BASE_URL,
  getToken,
} from '../httpClient.ts'

import type {
  LiveScreenPing,
  LiveScreenSession,
} from '../../types/liveScreen.ts'

type AccessTokenProvider = () =>
  string | null | Promise<string | null>

export function createLiveScreenConnection(
  apiBaseUrl: string = API_BASE_URL,
  getAccessToken: AccessTokenProvider = getToken
): HubConnection {

  return new HubConnectionBuilder()

    .withUrl(
      `${apiBaseUrl.replace(/\/+$/, '')}/hubs/live-screen`,
      {
        accessTokenFactory: async () =>
          (await getAccessToken()) ?? ''
      }
    )

    .withAutomaticReconnect([
      0,
      2000,
      5000,
      10000
    ])

    .configureLogging(LogLevel.Warning)

    .build()
}

export async function connectLiveScreen(
  connection: HubConnection
): Promise<LiveScreenPing> {

  if (
    connection.state ===
    HubConnectionState.Disconnected
  ) {
    await connection.start()
  }

  return connection.invoke<LiveScreenPing>(
    'Ping'
  )
}

export async function getLiveScreenSessions(
  connection: HubConnection
): Promise<LiveScreenSession[]> {

  return connection.invoke<LiveScreenSession[]>(
    'GetMySessions'
  )
}

export async function disconnectLiveScreen(
  connection: HubConnection
): Promise<void> {

  await connection.stop()
}
