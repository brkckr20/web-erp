-- AlterTable: kasa/banka hesabina bagli muhasebe (GL) hesap kodu
IF COL_LENGTH('dbo.kasa_banka_hesap', 'muhasebe_hesap_kodu') IS NULL
    ALTER TABLE [dbo].[kasa_banka_hesap] ADD [muhasebe_hesap_kodu] NVARCHAR(50) NULL;
