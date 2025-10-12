use anchor_lang::prelude::*;
use anchor_spl::{
    associated_token::AssociatedToken,
    token_2022::{mint_to_checked, MintToChecked},
    token_interface::{Mint, TokenAccount, TokenInterface},
};

#[derive(Accounts)]
pub struct TokenFactory<'info> {
    #[account(mut)]
    pub user: Signer<'info>,
    #[account(
        init,
        payer = user,
        mint::decimals = 9,
        mint::authority = user,
        extensions::transfer_hook::authority = user,
        extensions::transfer_hook::program_id = crate::ID,
    )]
    pub mint: InterfaceAccount<'info, Mint>,
    /// CHECK: ExtraAccountMetaList Account, will be checked by the transfer hook
    #[account(mut)]
    pub extra_account_meta_list: UncheckedAccount<'info>,
    // #[account(
    //     seeds = [b"whitelist"],
    //     bump
    // )]
    // pub blocklist: Account<'info, Whitelist>,
    #[account(
        init_if_needed,
        payer=user,
       associated_token::mint=mint,
        associated_token::token_program=token_program,
        associated_token::authority=user
    )]
    pub user_ata: InterfaceAccount<'info, TokenAccount>,
    pub associated_token_program: Program<'info, AssociatedToken>,
    pub system_program: Program<'info, System>,
    pub token_program: Interface<'info, TokenInterface>,
}

impl<'info> TokenFactory<'info> {
    pub fn init_mint(&mut self) -> Result<()> {
        msg!("Creating new mint: {}", self.mint.key());

        let cpi_accounts = MintToChecked {
            authority: self.user.to_account_info(),
            mint: self.mint.to_account_info(),
            to: self.user_ata.to_account_info(),
        };

        let cpi_ctx = CpiContext::new(self.token_program.to_account_info(), cpi_accounts);

        mint_to_checked(cpi_ctx, 100_000_000_000, 9)?;
        msg!("Minted 100 tokens to {}", self.user_ata.key());

        Ok(())
    }
}
