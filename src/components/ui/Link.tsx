import NextLink from 'next/link';
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react';

/**
 * `next/link` sem pré-carregamento automático. Por omissão o Next pede ao servidor cada link que aparece no ecrã
 * (11 pedidos ao abrir o início, 16 no feed), e cada pedido corre a sessão, os direitos e consultas à base: era a
 * maior parte das invocações e do CPU. Só o link tocado vai ao servidor. `prefetch` continua disponível caso a caso.
 */
const Link = forwardRef<ElementRef<typeof NextLink>, ComponentPropsWithoutRef<typeof NextLink>>(function Link({ prefetch = false, ...props }, ref) {
  return <NextLink ref={ref} prefetch={prefetch} {...props} />;
});

export default Link;
