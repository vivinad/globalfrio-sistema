using System;
using System.Security.Cryptography;

namespace Service
{
    /// <summary>
    /// Cifra y verifica las claves de los administradores con PBKDF2-SHA256 y una sal aleatoria.
    /// En la base de datos se guarda "iteraciones.sal.hash" (en Base64), nunca la clave.
    /// </summary>
    public static class ClaveSegura
    {
        private const int ITERACIONES = 100_000;
        private const int BYTES_SAL = 16;
        private const int BYTES_HASH = 32;

        public static string cifrar(string clave)
        {
            byte[] sal = RandomNumberGenerator.GetBytes(BYTES_SAL);
            byte[] hash = Rfc2898DeriveBytes.Pbkdf2(clave, sal, ITERACIONES, HashAlgorithmName.SHA256, BYTES_HASH);
            return ITERACIONES + "." + Convert.ToBase64String(sal) + "." + Convert.ToBase64String(hash);
        }

        public static bool verificar(string clave, string guardado)
        {
            if (string.IsNullOrEmpty(clave) || string.IsNullOrEmpty(guardado))
            {
                return false;
            }

            string[] partes = guardado.Split('.');
            if (partes.Length != 3 || !int.TryParse(partes[0], out int iteraciones))
            {
                return false;
            }

            byte[] sal = Convert.FromBase64String(partes[1]);
            byte[] esperado = Convert.FromBase64String(partes[2]);
            byte[] calculado = Rfc2898DeriveBytes.Pbkdf2(clave, sal, iteraciones, HashAlgorithmName.SHA256, esperado.Length);
            return CryptographicOperations.FixedTimeEquals(calculado, esperado);
        }
    }
}
