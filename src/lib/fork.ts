import { createPublicClient, http, type PublicClient } from 'viem'
import { mainnet } from 'viem/chains'
import { createAnvil } from '@viem/anvil'

export interface ForkOptions {
  readonly rpc: string
  readonly blockNumber?: bigint
  readonly port?: number
}

export interface Fork {
  readonly client: PublicClient
  readonly rpcUrl: string
  readonly stop: () => Promise<void>
}

function randomPort(): number {
  return 49152 + Math.floor(Math.random() * (65535 - 49152))
}

function isPortConflict(err: unknown): boolean {
  return (
    err instanceof Error &&
    (err.message.includes('address already in use') || err.message.includes('EADDRINUSE'))
  )
}

export async function createFork(options: ForkOptions): Promise<Fork> {
  const maxAttempts = options.port === undefined ? 3 : 1

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const port = options.port ?? randomPort()
    const anvil = createAnvil({
      forkUrl: options.rpc,
      forkBlockNumber: options.blockNumber,
      port,
      startTimeout: 30_000,
    })

    try {
      await anvil.start()
    } catch (err) {
      await anvil.stop().catch(() => undefined)
      if (attempt < maxAttempts - 1 && isPortConflict(err)) continue
      throw err
    }

    const rpcUrl = `http://${anvil.host}:${anvil.port}`
    const client = createPublicClient({
      chain: mainnet,
      transport: http(rpcUrl),
    })

    return {
      client,
      rpcUrl,
      stop: () => anvil.stop(),
    }
  }

  throw new Error('createFork: exhausted port retry attempts')
}
