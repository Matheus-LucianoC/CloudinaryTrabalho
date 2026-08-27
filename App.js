import React, { useState } from 'react';
import {
  View,
  Image,
  ActivityIndicator,
  Alert,
  ScrollView,
  Text,
  TouchableOpacity,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as Crypto from 'expo-crypto';

// ===============================
// CONFIGURAÇÃO DO CLOUDINARY
// ===============================

const CLOUD_NAME = 'hgspst6j';
const UPLOAD_PRESET = 'resenha';

// PEGUE ESTES DO SEU CLOUDINARY
const API_KEY = '924218879369128';
const API_SECRET = 'U1RWWca16vuy8_Nm6Eg33Euqmgc';

export default function UploadImagem() {
  const [imagem, setImagem] = useState(null);
  const [imagens, setImagens] = useState([]);
  const [enviando, setEnviando] = useState(false);
  const [excluindo, setExcluindo] = useState(null);

  // ===============================
  // SELECIONAR IMAGEM
  // ===============================

  const selecionarImagem = async () => {
    const resultado =
      await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

    if (!resultado.canceled) {
      setImagem(resultado.assets[0]);
    }
  };

  // ===============================
  // ENVIAR PARA O CLOUDINARY
  // ===============================

  const enviarCloudinary = async () => {
    if (!imagem) {
      Alert.alert(
        'Atenção',
        'Selecione uma imagem.'
      );
      return;
    }

    try {
      setEnviando(true);

      const formData = new FormData();

      formData.append('file', {
        uri: imagem.uri,
        type: imagem.mimeType || 'image/jpeg',
        name: imagem.fileName || 'imagem.jpg',
      });

      // Upload continua sendo UNSIGNED
      formData.append(
        'upload_preset',
        UPLOAD_PRESET
      );

      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`,
        {
          method: 'POST',
          body: formData,
        }
      );

      const data = await response.json();

      console.log(
        'RESPOSTA DO UPLOAD:',
        data
      );

      if (!response.ok) {
        throw new Error(
          data?.error?.message ||
            'Erro no upload'
        );
      }

      // Guardamos o public_id porque ele será
      // utilizado para excluir a imagem
      setImagens((lista) => [
        {
          id: data.public_id,
          url: data.secure_url,
        },
        ...lista,
      ]);

      setImagem(null);

      Alert.alert(
        'Sucesso',
        'Imagem enviada!'
      );
    } catch (error) {
      console.log(
        'ERRO NO UPLOAD:',
        error
      );

      Alert.alert(
        'Erro',
        error.message
      );
    } finally {
      setEnviando(false);
    }
  };

  // ===============================
  // GERAR ASSINATURA CLOUDINARY
  // ===============================

  const gerarAssinatura = async (
    publicId,
    timestamp
  ) => {
    /*
      Os parâmetros que serão enviados para
      o destroy precisam ser ordenados
      alfabeticamente.

      invalidate=true
      public_id=...
      timestamp=...
    */

    const stringParaAssinar =
      `invalidate=true&public_id=${publicId}&timestamp=${timestamp}`;

    // O API_SECRET é colocado no final
    const stringFinal =
      stringParaAssinar + API_SECRET;

    // Cloudinary aceita SHA-1 para essa assinatura
    const assinatura =
      await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA1,
        stringFinal
      );

    return assinatura;
  };

  // ===============================
  // EXCLUIR IMAGEM DO CLOUDINARY
  // ===============================

  const excluirImagem = async (item) => {
    try {
      setExcluindo(item.id);

      // Timestamp atual em segundos
      const timestamp =
        Math.floor(Date.now() / 1000);

      // Cria assinatura
      const signature =
        await gerarAssinatura(
          item.id,
          timestamp
        );

      console.log(
        'PUBLIC ID:',
        item.id
      );

      console.log(
        'TIMESTAMP:',
        timestamp
      );

      console.log(
        'SIGNATURE:',
        signature
      );

      // Monta os dados da requisição
      const formData = new FormData();

      formData.append(
        'public_id',
        item.id
      );

      formData.append(
        'timestamp',
        String(timestamp)
      );

      formData.append(
        'api_key',
        API_KEY
      );

      formData.append(
        'signature',
        signature
      );

      // Invalida cópias em cache do CDN
      formData.append(
        'invalidate',
        'true'
      );

      // Endpoint de DESTROY do Cloudinary
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/destroy`,
        {
          method: 'POST',
          body: formData,
        }
      );

      const data = await response.json();

      console.log(
        'RESPOSTA DA EXCLUSÃO:',
        data
      );

      if (!response.ok) {
        throw new Error(
          data?.error?.message ||
            'Erro ao excluir imagem'
        );
      }

      if (data.result !== 'ok') {
        throw new Error(
          data.result ||
            'Cloudinary não confirmou a exclusão'
        );
      }

      // Só remove da interface depois que
      // o Cloudinary confirmou
      setImagens((lista) =>
        lista.filter(
          (img) => img.id !== item.id
        )
      );

      Alert.alert(
        'Sucesso',
        'Imagem excluída do Cloudinary!'
      );
    } catch (error) {
      console.log(
        'ERRO AO EXCLUIR:',
        error
      );

      Alert.alert(
        'Erro',
        error.message
      );
    } finally {
      setExcluindo(null);
    }
  };

  // ===============================
  // CONFIRMAR EXCLUSÃO
  // ===============================

  const confirmarExclusao = (item) => {
    Alert.alert(
      'Excluir imagem',
      'Tem certeza que deseja excluir esta imagem do Cloudinary?',
      [
        {
          text: 'Cancelar',
          style: 'cancel',
        },
        {
          text: 'Excluir',
          style: 'destructive',
          onPress: () =>
            excluirImagem(item),
        },
      ]
    );
  };

  // ===============================
  // BOTÃO
  // ===============================

  const Botao = ({
    titulo,
    onPress,
    disabled,
    vermelho = false,
  }) => (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={{
        backgroundColor: vermelho
          ? '#d32f2f'
          : '#111',
        paddingVertical: 15,
        borderRadius: 12,
        alignItems: 'center',
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Text
        style={{
          color: '#fff',
          fontSize: 16,
          fontWeight: '600',
        }}
      >
        {titulo}
      </Text>
    </TouchableOpacity>
  );

  // ===============================
  // TELA
  // ===============================

  return (
    <ScrollView
      contentContainerStyle={{
        padding: 20,
        paddingTop: 60,
        paddingBottom: 60,
      }}
    >
      <Text
        style={{
          fontSize: 26,
          fontWeight: 'bold',
          marginBottom: 25,
        }}
      >
        Upload de imagens
      </Text>

      {/* =========================
          SELECIONAR
      ========================= */}

      <Botao
        titulo="Selecionar imagem"
        onPress={selecionarImagem}
        disabled={false}
      />

      {/* =========================
          IMAGEM SELECIONADA
      ========================= */}

      {imagem && (
        <View
          style={{
            marginTop: 25,
            gap: 15,
          }}
        >
          <Text
            style={{
              fontSize: 16,
              fontWeight: '600',
            }}
          >
            Imagem selecionada
          </Text>

          <Image
            source={{
              uri: imagem.uri,
            }}
            style={{
              width: '100%',
              height: 280,
              borderRadius: 16,
            }}
          />

          <Botao
            titulo={
              enviando
                ? 'Enviando...'
                : 'Enviar imagem'
            }
            onPress={enviarCloudinary}
            disabled={enviando}
          />
        </View>
      )}

      {/* =========================
          LOADING UPLOAD
      ========================= */}

      {enviando && (
        <View
          style={{
            marginVertical: 25,
            alignItems: 'center',
            gap: 8,
          }}
        >
          <ActivityIndicator
            size="large"
          />

          <Text>
            Enviando imagem...
          </Text>
        </View>
      )}

      {/* =========================
          LISTA DE IMAGENS
      ========================= */}

      {imagens.length > 0 && (
        <View
          style={{
            marginTop: 40,
          }}
        >
          <Text
            style={{
              fontSize: 22,
              fontWeight: 'bold',
            }}
          >
            Imagens adicionadas
          </Text>

          <Text
            style={{
              opacity: 0.6,
              marginVertical: 8,
            }}
          >
            {imagens.length}{' '}
            {imagens.length === 1
              ? 'imagem'
              : 'imagens'}
          </Text>

          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: 10,
            }}
          >
            {imagens.map((item) => (
              <View
                key={item.id}
                style={{
                  width: '48%',
                  marginBottom: 15,
                }}
              >
                {/* IMAGEM */}

                <Image
                  source={{
                    uri: item.url,
                  }}
                  style={{
                    width: '100%',
                    height: 160,
                    borderRadius: 12,
                  }}
                />

                {/* BOTÃO EXCLUIR */}

                <TouchableOpacity
                  onPress={() =>
                    confirmarExclusao(item)
                  }
                  disabled={
                    excluindo !== null
                  }
                  style={{
                    backgroundColor:
                      '#d32f2f',
                    paddingVertical: 10,
                    borderRadius: 10,
                    alignItems: 'center',
                    marginTop: 8,
                    opacity:
                      excluindo !== null
                        ? 0.5
                        : 1,
                  }}
                >
                  <Text
                    style={{
                      color: '#fff',
                      fontSize: 15,
                      fontWeight: '600',
                    }}
                  >
                    {excluindo === item.id
                      ? 'Excluindo...'
                      : 'Excluir'}
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </View>
      )}
    </ScrollView>
  );
}

