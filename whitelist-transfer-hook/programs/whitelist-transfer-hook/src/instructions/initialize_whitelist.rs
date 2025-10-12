use anchor_lang::prelude::*;

use crate::state::Whitelist;

#[derive(Accounts)]
#[instruction(address:Pubkey)]
pub struct InitializeWhitelist<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(
        init,
        payer = admin,
        space =8+Whitelist::INIT_SPACE,
        seeds = [b"whitelist",address.as_ref()],
        bump
    )]
    pub whitelist: Account<'info, Whitelist>,
    pub system_program: Program<'info, System>,
}

impl<'info> InitializeWhitelist<'info> {
    pub fn initialize_whitelist(
        &mut self,
        bumps: InitializeWhitelistBumps,
        address: Pubkey,
    ) -> Result<()> {
        // Initialize the whitelist with an empty address vector
        self.whitelist.set_inner(Whitelist {
            address,
            bump: bumps.whitelist,
        });
        msg!("Initialized whitelist for address: {}", address);

        Ok(())
    }
}
