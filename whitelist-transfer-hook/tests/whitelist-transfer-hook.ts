import * as anchor from "@coral-xyz/anchor";
import { Program } from "@coral-xyz/anchor";
import {
  TOKEN_2022_PROGRAM_ID,
  createMint,
  getAssociatedTokenAddressSync,
  createInitializeMintInstruction,
  getMintLen,
  ExtensionType,
  createTransferCheckedWithTransferHookInstruction,
  ASSOCIATED_TOKEN_PROGRAM_ID,
  createInitializeTransferHookInstruction,
  createAssociatedTokenAccountInstruction,
  createMintToInstruction,
  getAccount,
} from "@solana/spl-token";
import {
  SendTransactionError,
  SystemProgram,
  Transaction,
  sendAndConfirmTransaction,
} from "@solana/web3.js";
import { WhitelistTransferHook } from "../target/types/whitelist_transfer_hook";

describe("whitelist-transfer-hook", () => {
  // Configure the client to use the local cluster.
  const provider = anchor.AnchorProvider.env();
  anchor.setProvider(provider);

  const wallet = provider.wallet as anchor.Wallet;

  const program = anchor.workspace
    .whitelistTransferHook as Program<WhitelistTransferHook>;

  const mint2022 = anchor.web3.Keypair.generate();

  // Sender token account address
  const sourceTokenAccount = getAssociatedTokenAddressSync(
    mint2022.publicKey,
    wallet.publicKey,
    false,
    TOKEN_2022_PROGRAM_ID,
    ASSOCIATED_TOKEN_PROGRAM_ID
  );

  // Recipient token account address
  const recipient = anchor.web3.Keypair.generate();
  const destinationTokenAccount = getAssociatedTokenAddressSync(
    mint2022.publicKey,
    recipient.publicKey,
    false,
    TOKEN_2022_PROGRAM_ID,
    ASSOCIATED_TOKEN_PROGRAM_ID
  );

  // ExtraAccountMetaList address
  // Store extra accounts required by the custom transfer hook instruction
  const [extraAccountMetaListPDA] =
    anchor.web3.PublicKey.findProgramAddressSync(
      [Buffer.from("extra-account-metas"), mint2022.publicKey.toBuffer()],
      program.programId
    );

  const whitelist = anchor.web3.PublicKey.findProgramAddressSync(
    [Buffer.from("whitelist"), sourceTokenAccount.toBuffer()],
    program.programId
  )[0];

  it("Initializes the Whitelist", async () => {
    const tx = await program.methods
      .initializeWhitelist(sourceTokenAccount)
      .accountsPartial({
        admin: provider.publicKey,
        whitelist,
        systemProgram: anchor.web3.SystemProgram.programId,
      })
      .rpc();

    console.log("\nWhitelist initialized:", whitelist.toBase58());
    console.log("Transaction signature:", tx);
  });

  // it("Add user to whitelist", async () => {
  //   const tx = await program.methods
  //     .addToWhitelist(provider.publicKey)
  //     .accountsPartial({
  //       admin: provider.publicKey,
  //       whitelist,
  //     })
  //     .rpc();

  //   console.log("\nUser added to whitelist:", provider.publicKey.toBase58());
  //   console.log("Transaction signature:", tx);
  // });

  // it("Remove user to whitelist", async () => {
  //   const tx = await program.methods
  //     .removeFromWhitelist(provider.publicKey)
  //     .accountsPartial({
  //       admin: provider.publicKey,
  //       whitelist,
  //     })
  //     .rpc();

  //   console.log(
  //     "\nUser removed from whitelist:",
  //     provider.publicKey.toBase58()
  //   );
  //   console.log("Transaction signature:", tx);
  // });

  // it("Create Mint Account with Transfer Hook Extension", async () => {
  //   const extensions = [ExtensionType.TransferHook];
  //   const mintLen = getMintLen(extensions);
  //   const lamports =
  //     await provider.connection.getMinimumBalanceForRentExemption(mintLen);

  //   const transaction = new Transaction().add(
  //     SystemProgram.createAccount({
  //       fromPubkey: wallet.publicKey,
  //       newAccountPubkey: mint2022.publicKey,
  //       space: mintLen,
  //       lamports: lamports,
  //       programId: TOKEN_2022_PROGRAM_ID,
  //     }),
  //     createInitializeTransferHookInstruction(
  //       mint2022.publicKey,
  //       wallet.publicKey,
  //       program.programId, // Transfer Hook Program ID
  //       TOKEN_2022_PROGRAM_ID
  //     ),
  //     createInitializeMintInstruction(
  //       mint2022.publicKey,
  //       9,
  //       wallet.publicKey,
  //       null,
  //       TOKEN_2022_PROGRAM_ID
  //     )
  //   );

  //   const txSig = await sendAndConfirmTransaction(
  //     provider.connection,
  //     transaction,
  //     [wallet.payer, mint2022],
  //     {
  //       skipPreflight: true,
  //       commitment: "finalized",
  //     }
  //   );

  //   const txDetails = await program.provider.connection.getTransaction(txSig, {
  //     maxSupportedTransactionVersion: 0,
  //     commitment: "confirmed",
  //   });
  //   //console.log(txDetails.meta.logMessages);

  //   console.log("\nTransaction Signature: ", txSig);
  // });

  it("Create Token Accounts and Mint Tokens (stable)", async () => {
    // 100 tokens
    const amount = BigInt(100 * 10 ** 9);

    // 1) Tx A: Initialize the mint via your Anchor instruction (ensure mint2022 signs)
    const mintTokenIx = await program.methods
      .mintTokens()
      .accountsPartial({
        user: wallet.publicKey,
        mint: mint2022.publicKey,
        extraAccountMetaList: extraAccountMetaListPDA,
        userAta: sourceTokenAccount, // if your mint CPI also mints tokens to ATA
        associatedTokenProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
        tokenProgram: TOKEN_2022_PROGRAM_ID,
      })
      .signers([mint2022, wallet.payer])
      .rpc();

    const tx = mintTokenIx;

    // Quick check: ensure mint account exists and is owned by the token program
    const mintInfo = await provider.connection.getAccountInfo(
      mint2022.publicKey
    );
    console.log("Mint account info:", {
      exists: !!mintInfo,
      owner: mintInfo ? mintInfo.owner.toBase58() : null,
      lamports: mintInfo ? mintInfo.lamports : null,
      dataLen: mintInfo ? mintInfo.data.length : null,
    });

    // 2) Tx B: Create ATAs (they depend on the mint) and any other actions
    // const createSourceAtaIx = createAssociatedTokenAccountInstruction(
    //   wallet.publicKey,
    //   sourceTokenAccount,
    //   wallet.publicKey,
    //   mint2022.publicKey,
    //   TOKEN_2022_PROGRAM_ID,
    //   ASSOCIATED_TOKEN_PROGRAM_ID
    // );

    const sourceATA = await getAccount(
      provider.connection,
      sourceTokenAccount,
      "confirmed",
      TOKEN_2022_PROGRAM_ID
    );

    console.log("Source ATA:", sourceTokenAccount.toBase58());
    console.log("Source ATA balance:", Number(sourceATA.amount) / 10 ** 9);

    const createDestAtaIx = createAssociatedTokenAccountInstruction(
      wallet.publicKey,
      destinationTokenAccount,
      recipient.publicKey,
      mint2022.publicKey,
      TOKEN_2022_PROGRAM_ID,
      ASSOCIATED_TOKEN_PROGRAM_ID
    );

    const txB = new Transaction().add(createDestAtaIx);
    try {
      const sigB = await provider.sendAndConfirm(txB, [wallet.payer], {
        skipPreflight: false,
      });
      console.log("Tx B sig:", sigB);
    } catch (err) {
      console.error("Tx B (ATA creation) failed:", err);
      // when available, print logs
      if ((err as any).logs) console.error("logs:", (err as any).logs);
      throw err;
    }
  });

  // Account to store extra accounts required by the transfer hook instruction
  it("Create ExtraAccountMetaList Account", async () => {
    const initializeExtraAccountMetaListInstruction = await program.methods
      .initializeTransferHook()
      .accountsPartial({
        payer: wallet.publicKey,
        mint: mint2022.publicKey,
        extraAccountMetaList: extraAccountMetaListPDA,
        systemProgram: SystemProgram.programId,
      })
      .instruction();
    //.rpc();

    const transaction = new Transaction().add(
      initializeExtraAccountMetaListInstruction
    );

    const txSig = await sendAndConfirmTransaction(
      provider.connection,
      transaction,
      [wallet.payer],
      { skipPreflight: true, commitment: "confirmed" }
    );
    console.log(
      "\nExtraAccountMetaList Account created:",
      extraAccountMetaListPDA.toBase58()
    );
    console.log("Transaction Signature:", txSig);
  });

  it("Transfer Hook with Extra Account Meta", async () => {
    // 1 tokens
    const amount = 1 * 10 ** 9;
    const amountBigInt = BigInt(amount);

    const transferInstructionWithHelper =
      await createTransferCheckedWithTransferHookInstruction(
        provider.connection,
        sourceTokenAccount,
        mint2022.publicKey,
        destinationTokenAccount,
        wallet.publicKey,
        amountBigInt,
        9,
        [],
        "confirmed",
        TOKEN_2022_PROGRAM_ID
      );

    const transaction = new Transaction().add(transferInstructionWithHelper);

    try {
      // Send the transaction
      const txSig = await sendAndConfirmTransaction(
        provider.connection,
        transaction,
        [wallet.payer],
        { skipPreflight: false }
      );
      console.log("\nTransfer Signature:", txSig);
    } catch (error) {
      if (error instanceof SendTransactionError) {
        console.error("\nTransaction failed:", error.logs[4]);
      } else {
        console.error("\nUnexpected error:", error);
      }
    }
  });
});
