use anchor_lang::prelude::*;

use crate::state::Whitelist;

#[derive(Accounts)]
#[instruction(address:Pubkey)]
pub struct CloseWhitelist<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(
        mut,
        close=admin, 
        seeds = [b"whitelist",address.as_ref()],
        bump=whitelist.bump
    )]
    pub whitelist: Account<'info, Whitelist>,
    pub system_program: Program<'info, System>,
}

impl<'info> CloseWhitelist<'info> {
    pub fn close_whitelist(
        &mut self,
    ) -> Result<()> {
        msg!("Closing whitelist account: {}", self.whitelist.key());

        Ok(())
    }
}
