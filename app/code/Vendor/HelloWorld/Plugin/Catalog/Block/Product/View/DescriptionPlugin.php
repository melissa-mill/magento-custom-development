<?php
declare(strict_types=1);

namespace Vendor\HelloWorld\Plugin\Catalog\Block\Product\View;

use Magento\Catalog\Block\Product\View\Description;
use Magento\Framework\Escaper;

/**
 * Plugin for modifying the product description block
 */
class DescriptionPlugin {
    private const DESCRIPTION_BLOCK = "product.info.description";

    /**
     * Constructor
     * @param Escaper $escaper
     */
    public function __construct(
      private Escaper $escaper
    )
    {}

    /**
     * Modifies the HTML output of the product description block
     * @param Description $subject
     * @param string $result
     * @return string
     */
    public function afterToHtml(Description $subject, string $result): string {
        if ($subject->getNameInLayout() !== self::DESCRIPTION_BLOCK) {
            return $result;
        }
          
        $customText = $this->escaper->escapeHtml("Descripción modificada por Vendor_Module");
        
        return $result . "<p>" . $customText . "</p>";
    }
}
