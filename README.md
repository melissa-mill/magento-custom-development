# Prueba Técnica – Desarrollador Magento

## 1. Descripción
Solución de la prueba técnica para el cargo de Desarrollador Magento.

Se implementó un módulo personalizado `Vendor_HelloWorld` y un tema frontend `Vendor/customtheme` para Magento 2.

La solución incluye:
- Un controlador frontend que muestra un mensaje personalizado.
- Un plugin para extender la salida del bloque de descripción del producto.
- Un tema basado en Magento Luma, con logo personalizado.
- Una personalización de estilos LESS para mostrar en rojo el título del producto.

## 2. Requisitos
- Magento 2 (Adobe Commerce / Magento Open Source).
- PHP: versión compatible con la instalación de Magento.
- Composer.
- Base de datos configurada para Magento.

## 3. Instalación y ejecución

### 3.1. Instalar el módulo
1. Copiar el módulo `Vendor_HelloWorld` de modo que quede ubicado en `app/code/Vendor/HelloWorld`.
2. Ejecutar los siguientes comandos desde la raíz del proyecto:
```bash
bin/magento module:enable Vendor_HelloWorld
bin/magento setup:upgrade
bin/magento cache:flush
```
3. Para entornos en modo producción, ejecutar también:
```bash
bin/magento setup:di:compile
```

### 3.2. Aplicar el tema
1. Copiar el tema `customtheme` en `app/design/frontend/Vendor/customtheme`.
2. Ejecutar:
```bash
bin/magento setup:upgrade
bin/magento cache:flush
```
3. Desde el administrador de Magento, acceder a *Content → Design → Configuration*.
4. Editar la configuración del Store View correspondiente y seleccionar **Custom Theme** en la opción *Default Theme*.
5. Guardar los cambios.
6. En modo producción, ejecutar:
```bash
bin/magento setup:static-content:deploy -f
```

![customtheme](docs/images/customtheme.png)

## 4. Solución y decisiones técnicas

### Punto 1. Crear una ruta personalizada
Crear un módulo simple Vendor/HelloWorld que cumpla:
- Tenga un controlador frontend en la ruta: /helloworld/index/index
- Devuelva un texto en pantalla: "Hola Mundo desde mi módulo"

#### Solución
Se agregaron los archivos base para la creación del módulo Vendor_HelloWorld en la ruta app/code: `etc/module.xml` y `registration.php`. Para disponibilizar la ruta `/helloworld/index/index` se crearon los siguientes archivos:
  - `etc/frontend/routes.xml`: define el nombre del router y el frontName que corresponde a la primera parte de la URL.
  - `Controller/Index/Index.php`: implementa el controlador que gestiona la ruta y devuelve un resultado de tipo Page.
  - `view/frontend/layout/helloworld_index_index.xml`: define la estructura de la página y registra el bloque que mostrará el contenido. 
  - `view/frontend/templates/index.phtml`: contiene el HTML con el contenido que se quiere mostrar en la ruta creada.

![Ruta personalizada](docs/images/helloworld-route.png)

### Punto 2. Extender la descripción del producto
Sobrescribir un bloque o clase existente:
- Haz un override de la clase `Magento\Catalog\Block\Product\View\Description`

Modifica la salida del método `toHtml()` para que, además de mostrar la descripción original del producto, se muestre un texto adicional al final: Descripción modificada por Vendor_Module
- El cambio debe reflejarse en el frontend, en la página de detalle de producto, debajo de la descripción.

#### Solución
1. Se implementó un plugin de tipo *after* sobre la clase `Magento\Catalog\Block\Product\View\Description`.
2. La configuración se realizó en `etc/frontend/di.xml` para que el plugin se aplique sólo en el frontend.
3. Se utilizó el método `afterToHtml()` para modificar el HTML generado por el bloque después de ejecutar el método original. Se validó el nombre del bloque con `getNameInLayout()` para asegurar que el nuevo contenido se muestre únicamente en el bloque *product.info.description*.
4. Se usó Escaper para evitar insertar contenido HTML sin escapar, es decir, para evitar agregar texto que pueda romper la estructura del diseño; el nuevo texto se concatena al resultado original para que se conserve la descripción del producto.

Archivos creados:
- `etc/frontend/di.xml`
- `Plugin/Catalog/Block/Product/View/DescriptionPlugin.php`

![Descripción del producto](docs/images/product-description.png)

### Punto 3. Crear un tema personalizado
Crear un nuevo tema en este nuevo módulo llamado customtheme que cumpla:
- Se base en Magento/luma.
- Reemplace el logo del sitio por una imagen personalizada.

#### Solución
Para agregar el nuevo tema se crearon los siguientes archivos en la ruta `app/design/frontend/Vendor/customtheme`:
  - `theme.xml`: define el nombre del tema y el tema padre, en este caso Magento/luma.
  - `registration.php`: registra el tema en el sistema.

Para reemplazar el logo se agrega un archivo con el nombre **logo** y con extensión **svg** en la ruta `app/design/frontend/Vendor/customtheme/web/images/logo.svg`.

### Punto 4. Personalizar tema
Personalizar el nuevo tema para que en la página de detalle de producto, el título del producto se muestre en color rojo.

#### Solución
Para modificar el color del título del producto se agrega una carpeta para el módulo Magento_Catalog y ahí se crea el archivo que contiene los estilos `customtheme/Magento_Catalog/web/css/source/_extend.less`. Este archivo se crea para extender los estilos del tema padre sin sobrescribir, aquí se usan las clases correspondientes al título de la página de producto y se agrega la instrucción para el cambio de color.

![Tema personalizado](docs/images/customtheme-personalization.png)

### Punto 5. Registro y habilitación del módulo y el tema
Explica qué pasos seguirías para registrar y habilitar el módulo y el tema una vez creados.

#### Solución
**Módulo:**

1. Crear `registration.php` para registrar el módulo.
2. Definir el módulo en `etc/module.xml`.
3. Ejecutar `bin/magento module:enable Vendor_HelloWorld`.
4. Ejecutar `bin/magento setup:upgrade`.
5. Limpiar la caché.

**Tema:**

1. Crear `theme.xml` indicando el nombre y el tema padre.
2. Crear `registration.php` para registrar el tema.
3. Ubicarlo en `app/design/frontend/Vendor/customtheme`.
4. Ejecutar `bin/magento setup:upgrade`.
5. Seleccionarlo desde Content → Design → Configuration.
6. Desplegar los archivos estáticos cuando el entorno lo requiera.

## 5. Preguntas teóricas

### 1. ¿Qué diferencia hay entre bloques, layouts y templates en Magento?
El layout es un archivo xml que representa la estructura de la página; en él se definen los bloques a los cuales se les asocia un template, este template es un archivo phtml; los bloques se ubican en determinado contenedor en el layout y permiten mostrar el contenido que se define en el template. Para asociar un template a un bloque se usa el atributo *template* en el cual se asigna la ruta hacia el archivo phtml.

A continuación se define el bloque *my_block* y se le asocia el template *index.phtml*
```xml
<block name="my_block" template="Vendor_Module::index.phtml">
```

### 2. ¿Qué es un Dependency Injection (DI) y en qué archivo se suele configurar?
Dependency Injection es un patrón de diseño que permite que una clase reciba las dependencias que necesita para funcionar correctamente en lugar de crearlas ella misma, la forma recomendada de inyección es mediante el constructor de la clase. En Magento el Object Manager es el encargado de crear los objetos y resolver las dependencias. Algunas configurarciones se pueden definir en el archivo `di.xml` donde se definen los preference, plugins y arguments.

### 3. Explica la diferencia entre:
  - preference
  - plugin
  - observer
  ¿En qué caso usarías cada uno?

Un preference permite sobrescribir una clase completa, es decir, cuando se solicite una clase específica se retornará la clase definida en el preference.
Un plugin modifica el comportamiento de un método público, existen tres tipos: el plugin before se ejecuta justo antes del método original y permite personalizar los argumentos; el plugin around permite ejecutar lógica antes y después, o definir si se ejecuta el método o no; el plugin after se ejecuta  después del método original y permite cambiar el resultado que retorna. Se recomienda usar, siempre que se pueda, plugins cuando se necesite modificar el comportamiento de alguna funcionalidad.
Un observer permite ejecutar código custom cuando un evento es lanzado. Un evento se lanza cuando determinada acción es disparada, cuando esto sucede, el evento le puede enviar información a los observers que estén escuchando.

| Mecanismo | Cuándo utilizarlo | Ejemplo |
| --- | --- | --- |
| *Preference* | Cuando se necesite sustituir una implementación completa de una clase o interfaz | Sustituir una implementación de un servicio |
| *Plugin* | Cuando se necesite modificar el comportamiento de un método público sin reemplazar toda la clase | Agregar información al resultado de `toHtml()` |
| *Observer* | Cuando se necesite ejecutar una acción como respuesta a un evento | Ejecutar una acción después de que se genere un pedido |

### 4. ¿Qué es un patch (Data/Schema Patch) y para qué se utiliza?
Un data patch contiene instrucciones para modificar datos en la base de datos, este patch se puede usar para crear atributos de producto, crear bloques o páginas CMS. Un data patch sólo se ejecuta una vez, Magento registra los patches ejecutados en la tabla *patch_list*. Un schema patch contiene instrucciones para modificar la estructura de la base de datos, se puede usar para modificaciones complejas.

### 5. ¿Qué es el cache en Magento y cómo se limpia desde consola?
Magento guarda en caché páginas, configuraciones, layouts y bloques para que no se tenga que hacer peticiones de archivos al servidor cada vez que un usuario visita el sitio y así consumir menos recursos. Existen dos comandos para limpiar la caché:
- `bin/magento cache:flush`: elimina el contenido del almacenamiento en caché, incluyendo el que puede ser compartido con otros procesos.
- `bin/magento cache:clean`: limpia los tipos de caché de Magento que estén habilitados.

### 6. ¿Qué son los scopes de configuración (global, website, store view)?
Los scopes permiten definir configuraciones, que se heredan de arriba a abajo (global → website → store → store view), y que afectan únicamente a nivel global, website o store view. *Global* afecta todo el sistema. El *Website* tiene configuraciones como métodos de pago y envío, catálogo de productos; un website puede tener múltiples *Stores* los cuales comparten el catálogo de productos, pero pueden tener un grupo de productos diferentes cada uno; cada store tiene al menos un *Store View*, se pueden tener más store views para, por ejemplo, agregar soporte de idiomas o manejar distintos temas.

### 7. Explica cómo funciona el sistema de eventos en Magento y da un ejemplo de uso.
Magento utiliza un sistema de eventos que permite ejecutar código personalizado cuando ocurre una acción específica en el sistema. Cuando se produce una acción se puede lanzar un evento mediante el método `dispatch()`, al que se le pasa el nombre del evento y, opcionalmente, un arreglo de datos que se pueden enviar al observer que esté escuchando.

Ejemplo: Si quisiera ejecutar una acción después de que un usuario inicia sesión, podría utilizar el evento `customer_login` y registrar un observer en el archivo `events.xml` que reciba los datos de usuario para ejecutar una lógica adicional.

## 6. Configuración en el Administrador

### 1. ¿En qué ruta del Administrador se pueden configurar las URLs amigables (SEO) de productos y categorías?
Para configurar las URLs amigables hay dos rutas:
- *Stores* → *Settings → Configuration*, en la sección *Web* dentro de *General* buscar la opción **Search Engine Optimization**, al cambiar a *Yes* la configuración *Use Web Server Rewrites* se elimina el index.php de las URLs.
- *Stores* → *Settings → Configuration*, en la sección *Catalog* dentro de *Catalog* buscar la opción **Search Engine Optimization**, se puede definir la terminación en *Product URL Suffix* y *Category URL Suffix*.

### 2. Crea un atributo de producto tipo texto llamado "Fabricante" y haz que se muestre en la ficha de producto. Explica los pasos.
Para crear un atributo de producto se debe acceder desde *Stores* a **Attributes → Product**, se crea un nuevo atributo y se definen el *Default Label* y el tipo; para que sea visible en el storefront se debe configurar en la pestaña *Storefront Properties* la opción *Visible on Catalog Pages on Storefront* en *Yes*. Luego, desde *Stores* accede a **Attributes → Attribute Set** y selecciona el attribute set donde se quiere mostrar el atributo de producto, a continuación se arrastra de la sección *Unassigned Attributes* a *Groups* y se guardan los cambios.

**Creación y configuración básica del attribute**

![Configuración product attribute](docs/images/product-attribute-1.png)
![Configuración product attribute](docs/images/product-attribute-1-1.png)

**Configuración en el producto**

![product attribute](docs/images/product-attribute.png)

**Product attribute en el detalle del producto**

![Product attribute en detalle del producto](docs/images/product-attribute-2.png)

### 3. ¿Cómo se crea una regla de precio en carrito desde el administrador y qué opciones principales permite configurar?
Para crear una regla de precio en carrito se accede desde *Marketing* a *Promotions → Cart Price Rules*, se selecciona la opción de agregar nueva regla. A continuación se mostrará un formulario con los diferentes datos necesarios para crear la regla, como:
- *Rule Name*: nombre de la regla.
- *Active*: si está activa o no.
- *Websites*: websites en los que se puede usar la regla.
- *Customer Groups*: usuario logueado o no, wholesale, retailer.
- *Coupon*: con cupón o sin cupón específico.
- *Uses per Customer*: cantidad de veces que un usuario logueado puede usar la regla.
- *From / To*: vigencia de la regla.
- *Conditions*: las condiciones que se deben cumplir para que se aplique la regla.
- *Apply*: el tipo de promoción.
- *Discount Amount*: la cantidad de descuento.
- *Apply to Shipping Amount*: si el descuento también se aplica al envío.
- *Manage coupon codes*: cantidad de cupones disponibles, longitud del código, formato del código.

### 4. ¿Dónde configurarías el correo de contacto general de la tienda?
El correo de contacto general de la tienda se configura en la sección *Store Email Addresses*, los pasos para acceder a esta sección son:

  1. En *Stores* seleccionar *Settings → Configuration* 
  2. Entrar en la sección *General*
  3. Seleccionar *Store Email Addresses*
  4. En la sección *General Contact* reemplazar el campo **Sender Email** por el correo de contacto

## 7. Supuestos y consideraciones
- Se asume que la instalación de Magento ya está configurada y funcionando.
- El módulo utiliza Magento_Catalog, por lo que se considera que este módulo está instalado y habilitado.
- El texto adicional se muestra únicamente en el bloque `product.info.description` de la página de detalle del producto.
