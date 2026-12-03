import { describe, expect, test } from "bun:test";
import {
  gravarPendente,
  lerPendente,
  limparPendente,
  resolverCandidatoAusente,
} from "./registroRecompensa";
import type { RegistroPendente } from "./registroRecompensa";

function criarStorageMemoria(): { storage: Storage; mapa: Map<string, string> } {
  const mapa = new Map<string, string>();
  const storage = {
    get length() {
      return mapa.size;
    },
    clear() {
      mapa.clear();
    },
    getItem(key: string) {
      return mapa.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(mapa.keys())[index] ?? null;
    },
    removeItem(key: string) {
      mapa.delete(key);
    },
    setItem(key: string, value: string) {
      mapa.set(key, value);
    },
  } as Storage;
  return { storage, mapa };
}

function criarStorageQueLanca(): Storage {
  const falhar = () => {
    throw new Error("QuotaExceededError");
  };
  return {
    get length() {
      return 0;
    },
    clear: falhar,
    getItem: falhar,
    key: falhar,
    removeItem: falhar,
    setItem: falhar,
  } as Storage;
}

describe("registroRecompensa", () => {
  test("CA-5: isola registros por usuarioId e limpa corretamente", () => {
    const { storage } = criarStorageMemoria();
    const regA: RegistroPendente = {
      sessaoId: "sessao-a",
      antes: {
        xpTotal: 100,
        nivel: 2,
        patente: { codigo: "STARGAZER", nome: "Stargazer" },
        insignias: ["BADGE_FIRST_LIGHT"],
        constelacoes: [],
      },
    };
    const regB: RegistroPendente = {
      sessaoId: "sessao-b",
      antes: null,
    };

    gravarPendente("user-a", regA, storage);
    gravarPendente("user-b", regB, storage);

    expect(lerPendente("user-a", storage)).toEqual(regA);
    expect(lerPendente("user-b", storage)).toEqual(regB);

    limparPendente("user-a", storage);
    expect(lerPendente("user-a", storage)).toBeNull();
    expect(lerPendente("user-b", storage)).toEqual(regB);
  });

  test("CA-5: JSON corrompido ou formato invalido devolve null e remove chave", () => {
    const { storage, mapa } = criarStorageMemoria();
    const chave = "slt:recompensa-pendente:user-x";

    mapa.set(chave, "{json-quebrado");
    expect(lerPendente("user-x", storage)).toBeNull();
    expect(mapa.has(chave)).toBe(false);

    mapa.set(chave, JSON.stringify({ sessaoId: "s1", antes: { nivel: "invalido" } }));
    expect(lerPendente("user-x", storage)).toBeNull();
    expect(mapa.has(chave)).toBe(false);

    mapa.set(chave, JSON.stringify({ sessaoId: "", antes: null }));
    expect(lerPendente("user-x", storage)).toBeNull();
    expect(mapa.has(chave)).toBe(false);
  });

  test("CA-5: engole excecoes quando Storage lanca", () => {
    const storage = criarStorageQueLanca();
    const registro: RegistroPendente = { sessaoId: "s1", antes: null };

    expect(() => gravarPendente("user-1", registro, storage)).not.toThrow();
    expect(() => lerPendente("user-1", storage)).not.toThrow();
    expect(lerPendente("user-1", storage)).toBeNull();
    expect(() => limparPendente("user-1", storage)).not.toThrow();
  });
});

describe("resolverCandidatoAusente", () => {
  test("CA-6: sem registro no storage devolve antes null mesmo havendo sessao anterior", () => {
    expect(resolverCandidatoAusente(null, "sessao-x")).toEqual({
      sessaoId: "sessao-x",
      antes: null,
    });
  });

  test("CA-6: usa sessaoId e antes do registro no storage quando presente", () => {
    const registro: RegistroPendente = {
      sessaoId: "sessao-pendente",
      antes: {
        xpTotal: 150,
        nivel: 3,
        patente: { codigo: "STARGAZER", nome: "Stargazer" },
        insignias: ["BADGE_FIRST_LIGHT"],
        constelacoes: [],
      },
    };
    expect(resolverCandidatoAusente(registro, "sessao-pendente")).toEqual({
      sessaoId: "sessao-pendente",
      antes: registro.antes,
    });
  });

  test("CA-6: retorna null sem registro e sem sessao anterior", () => {
    expect(resolverCandidatoAusente(null, null)).toBeNull();
  });
});
